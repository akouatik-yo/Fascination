/* Les maladroits — ml-cinema.js : « Le petit cinéma », une dizaine de minutes sans rien toucher.
 *  Des numéros enchaînés (les tiens d'abord s'il y en a, puis les pensionnaires : premier essai, l'idée, des générations plus tard).
 *  Rien n'est rejoué d'un enregistrement : chaque numéro est la vraie physique, au même pas qu'à l'entraînement. Comme elle est reproductible,
 *  une copie sans image court un peu en avance et dit au réalisateur où seront les chutes, les rétablissements, les dépassements et les échecs de peu :
 *  il peut ralentir AVANT, ou garder un gros plan sur les yeux pour après. ML.vues.cinema */
(function (g) {
  'use strict';
  const ML = g.ML, borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const el = (balise, classe, texte) => { const e = document.createElement(balise); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; };
  const CSS = `
  .mn-noir{position:absolute;inset:0;background:#0c0603;opacity:0;transition:opacity .7s;pointer-events:none!important}
  .mn-noir.la{opacity:1}
  .mn-titre{position:absolute;left:50%;top:72px;transform:translateX(-50%);width:max-content;max-width:calc(100% - 28px);text-align:center;font-style:italic;font-size:clamp(19px,2.6vw,30px);text-shadow:0 2px 12px #000,0 0 3px #000;opacity:0;transition:opacity 1.1s;pointer-events:none!important}
  .mn-titre.la{opacity:1}
  .mn-titre small{display:block;font-size:.62em;color:#dfc69c;margin-top:3px}
  body.ml-efface[data-ml-vue=cinema] .ml-haut,body.ml-efface[data-ml-vue=cinema] .ml-titre{opacity:0}
  body.ml-efface[data-ml-vue=cinema] .ml-haut *{pointer-events:none}
  body[data-ml-vue=cinema] .ml-titre{display:none}
  .mn-mot{position:absolute;left:50%;top:72px;transform:translateX(-50%);font-style:italic;font-size:clamp(16px,2vw,22px);text-shadow:0 2px 10px #000;opacity:0;transition:opacity .8s;pointer-events:none!important;white-space:nowrap}
  .mn-mot.la{opacity:.95}
  `;
  const MOTS = { chute: ['Oh.', 'Aïe.', 'Pas cette fois.'], releve: ['Et on recommence.', 'Debout.', 'Encore une fois.'], presque: ['Presque.', 'Tout juste.'], passe: ['Un peu plus loin que l’autre.', 'On se double poliment.'] };

  function creer(ctx) {
    const S = ctx.scene;
    if (!document.getElementById('mn-style')) { const s = el('style'); s.id = 'mn-style'; s.textContent = CSS; document.head.append(s); }
    const noir = el('div', 'mn-noir'), titre = el('div', 'mn-titre'), mot = el('div', 'mn-mot');
    ctx.hote.append(noir, titre, mot);

    let liste = [], n = -1, N = null, coureurs = [], T = 0, ecoule = 0, total = 0, pause = false, actif = false, W = 1, H = 1, verrou = null, finTitre = 0, finMot = 0;
    let plan = null, dernierRalenti = -30, dernierGros = -12, dernierMot = -10, fin = 0, sortant = 0, decor = 'table', copie = null, attente = false;
    const port = () => W / H < 0.9;

    // ——————————————————————————————— le programme
    function programme() {
      const l = [], P = ML.pensionnaires, gal = ML.pensionnaire('galet'), et = (p, q) => p.etapes && p.etapes[q];
      const solo = (p, commande, titreN, sous, duree, o) => commande && l.push(Object.assign({ titre: titreN, sous, duree, cr: [{ plan: p.plan, commande, teinte: null, index: P.indexOf(p) < 0 ? 0 : P.indexOf(p) }] }, o || {}));
      const meilleure = (p, k) => { const c = et(p, 'premiere'); if (!c) return null; const notes = p.notes && p.notes.premiere; const ordre = c.map((x, i) => i).sort((a, b) => (notes ? notes[b] - notes[a] : 0)); return c[ordre[k || 0]]; };
      // 1 · le galet, depuis le tout début
      solo(gal, et(gal, 'ouverture') || meilleure(gal), 'Il était une fois un galet qui voulait marcher.', 'Premier essai', 26, { genre: 'ouverture' });
      const freres = et(gal, 'premiere');
      if (freres) l.push({ titre: 'Il n’était pas seul à vouloir.', sous: 'Ses frères et sœurs, premier jour', duree: 18, genre: 'fratrie', cr: [1, 3, 6, 7].map((i, k) => ({ plan: gal.plan, commande: freres[i] || freres[k], index: [0, 1, 5, 3][k] })) });
      // 2 · les tiens
      const tiens = [];
      for (const f of (ctx.memoire.familles || []).slice().reverse()) {
        if (!f.plan || !f.ids || f.cousines) continue; const rec = (f.gardes || []).find((i) => i.id === f.ids.record); const deb = (f.gardes || []).find((i) => i.id === (f.ids.fondateurs || [])[0]);
        if (rec && f.gen > 1) tiens.push({ nom: f.nom || f.plan.nom, plan: f.plan, rec, deb, gen: rec.gen });
        if (tiens.length >= 3) break;
      }
      for (const c of (ctx.memoire.creatures || []).slice(-3)) { const pl = c.plan || c; if (pl && pl.pieces && !tiens.some((t) => t.plan.id === pl.id)) tiens.push({ nom: pl.nom || 'Ta créature', plan: pl, rec: { commande: c.commande || ML.commande.neuve(pl, ML.graineDe(pl.id || pl.nom || 'x')) }, gen: 0, neuve: !c.commande }); }
      const numerosTiens = tiens.map((t) => ({ titre: t.neuve ? t.nom + ', qui n’a encore rien appris.' : t.nom + ', élevée par toi.', sous: t.gen > 1 ? 'Génération ' + t.gen : t.neuve ? 'Premier essai' : 'Ta créature', duree: 20, cr: [{ plan: t.plan, commande: t.rec.commande, index: 2 }] }));
      // 3 · les pensionnaires, trois actes chacun
      const autres = P.filter((p) => p.id !== 'galet' && p.etapes);
      const actes = (p) => {
        solo(p, meilleure(p), p.nom + '.', p.phrase, 15, { genre: 'entree' });
        solo(p, et(p, 'idee'), 'Puis une idée lui vient.', p.notes && p.notes.idee ? 'Génération ' + p.notes.idee.gen : '', 15);
        solo(p, et(p, 'championne'), 'Et à force de recommencer…', p.notes && p.notes.championne ? 'Génération ' + p.notes.championne.gen : '', 22);
      };
      autres.slice(0, 3).forEach(actes);
      solo(gal, et(gal, 'championne'), 'Le galet, lui, n’avait pas renoncé.', gal.notes && gal.notes.championne ? 'Génération ' + gal.notes.championne.gen : '', 22);
      l.push(...numerosTiens.slice(0, 2));
      // 4 · les cousines
      const co = ML.acquis && ML.acquis.cousines;
      if (co) {
        const champ = (f) => f.lignee.gardes.find((i) => i.id === f.lignee.ids.record);
        l.push({ titre: 'Deux cousines. Le même corps, le même premier pas.', sous: co.familles[0].nom + ' et ' + co.familles[1].nom + ', soixante-dix générations plus tard', duree: 24, genre: 'course', cr: co.familles.map((f, k) => ({ plan: gal.plan, commande: champ(f).commande, index: k * 5, teinte: k ? 'canard' : 'brique' })) });
      }
      autres.slice(3, 5).forEach(actes);
      // 5 · le salon, quand la maison l'a ouvert
      if (ML.decors && ML.decors.salon && ML.parcours && ML.parcours.decouverte) {
        try { // celles qui ont réellement appris la traversée (ml-acquis-salon.js), les deux plus rapides ; sinon, les championnes de la table qui essaient
          const terrain = ML.parcours.terrain(ML.parcours.decouverte());
          let ecole = (ML.acquisSalon || []).filter((q) => q.temps).sort((x, y) => x.temps - y.temps).slice(0, 2);
          if (!ecole.length) ecole = [{ id: 'galet', commande: et(gal, 'championne') }, { id: 'accordeon', commande: et(ML.pensionnaire('accordeon'), 'championne') }];
          ecole.forEach((q, k) => { const p = ML.pensionnaire(q.id); if (p) solo(p, q.commande, k ? p.nom + ' tente aussi la traversée.' : 'Un jour, le salon.', 'Du fauteuil jusqu’au bouton de nacre', q.temps ? Math.ceil(q.temps) + 5 : 32, { terrain, decor: 'salon', genre: 'salon' }); }); } catch (e) { console.error(e); }
      }
      l.push(...numerosTiens.slice(2));
      autres.slice(5).forEach(actes);
      // 6 · le salut
      const troupe = [gal, ...autres].filter((p) => et(p, 'championne'));
      for (let i = 0; i < troupe.length; i += 4) l.push({ titre: i ? 'Personne ne marche pareil.' : 'Les voilà tous.', sous: troupe.slice(i, i + 4).map((p) => p.nom).join(' · '), duree: 22, genre: 'salut', cr: troupe.slice(i, i + 4).map((p) => ({ plan: p.plan, commande: et(p, 'championne'), index: P.indexOf(p) })) });
      solo(gal, et(gal, 'ouverture') || meilleure(gal), 'Et demain, ils recommenceront.', '', 16, { genre: 'fin' });
      return l;
    }
    const dureeTotale = () => liste.reduce((t, q) => t + q.duree + 1.2, 0);

    // ——————————————————————————————— un numéro
    function retirer() { for (const c of coureurs) S.retirer(c.f); coureurs = []; }
    function monter(k) {
      retirer(); alterne = -1; depuisPlan = 0; finMot = 0; mot.classList.remove('la'); n = ((k % liste.length) + liste.length) % liste.length; N = liste[n]; N.vu = null; N.tete = null; N.arrive = 0; T = 0; fin = 0; sortant = 0; plan = null; pente = 0;
      const d = N.decor || 'table'; if (copie) { copie.detruire(); copie = null; }
      if (d !== decor) { decor = d; attente = true; const k0 = n; S.decor(d).then(() => { if (n === k0) attente = false; }, () => { attente = false; }); } else attente = false;
      if (d === 'salon') { const D = S.decorActif; if (D.terrain) D.terrain(N.terrain, { pistes: 1 }); if (D.copie) copie = D.copie(N.terrain, 0, 0); }
      const lanes = N.cr.length;
      coureurs = N.cr.map((q, i) => {
        const M = ML.monde(N.terrain || null, 1), A = M.poser(q.plan, q.commande);
        const f = S.ajouter(q.plan, { teinte: q.teinte || undefined, index: q.index || 0, graine: 5 + (q.index || 0) * 97 });
        f.xLibre = 0; f.zLibre = lanes > 1 ? -i * (port() ? 9.5 : 10.5) : 0; f.poses(A.precedentes, A.poses, 1);
        // l'éclaireur : la même physique, sans image, qui court devant
        const V = ML.monde(N.terrain || null, 1, { leger: true }), B = V.poser(q.plan, q.commande);
        return { M, A, f, V, B, z: f.zLibre, tombe: false, moment: '', e: { debout: 0, tombe: false, tTombe: 0, danger: -9 } };
      });
      evenements = []; vus = new Set();
      S.ruban(d === 'table', 4.4);
      titre.replaceChildren(document.createTextNode(N.titre)); if (N.sous) titre.append(el('small', '', N.sous));
      signature = ''; cadrer(0, true);
    }
    let evenements = [], vus = new Set(), pente = 0;
    function eclairer(budget) {
      if (!N) return;
      const jusqua = Math.min(N.duree, T + 8), t0 = performance.now();
      let tete = -1;
      while (performance.now() - t0 < budget) {
        let fait = false;
        for (let k = 0; k < coureurs.length; k++) {
          const c = coureurs[k]; if (c.V.t >= jusqua) continue; fait = true;
          for (let i = 0; i < 24; i++) {
            c.V.pas(); const E = c.B.etat, e = c.e, t = c.V.t, h = c.B.humeur();
            if (!E.tombe && E.hauteur > 0.62) e.debout += ML.pasFixe; else if (E.tombe) { if (!e.tombe && e.debout > 0.5 && t > 1) { e.tombe = true; e.debout = 0; evenements.push({ t, k, type: 'chute' }); } e.tombe = e.tombe || e.debout > 0.5; }
            if (e.tombe && !E.tombe && e.debout > 0.8) { e.tombe = false; evenements.push({ t: t - 0.8, k, type: 'releve' }); }
            if (h.peur > 0.6 && t - e.danger > 4 && !E.tombe) e.danger = t;
            if (e.danger > 0 && t - e.danger > 1.2 && e.danger > 1) { if (!E.tombe && !e.tombe) evenements.push({ t: e.danger, k, type: 'presque' }); e.danger = -e.danger; }
          }
        }
        if (!fait) break;
      }
      if (coureurs.length > 1) { const m = coureurs.map((c) => c.A.etat.centre[0]), k = m.indexOf(Math.max(...m)); tete = k; if (N.tete != null && k !== N.tete && T > 3 && m[k] - m[N.tete] > 2.5) { if (!vus.has('passe' + k)) { vus.add('passe' + k); souffler('passe'); } N.tete = k; } else if (N.tete == null) N.tete = tete; }
    }
    function souffler(type) {
      if (ecoule - dernierMot < 16 || finTitre > 0) return; dernierMot = ecoule;
      const l = MOTS[type]; mot.textContent = l[Math.floor(ecoule) % l.length]; mot.classList.add('la'); finMot = ecoule + 2.6;
    }

    // ——————————————————————————————— le réalisateur
    function regarder() {
      // ce qui va arriver : on se prépare un peu avant
      for (const e of evenements) {
        const cle = e.type + e.k + e.t.toFixed(2); if (vus.has(cle) || e.t - T > 0.35) continue;
        vus.add(cle); if (T - e.t > 0.3) continue;
        if (T < (coureurs.length > 1 ? 9 : 4) && e.type !== 'releve') continue;          // d'abord on voit tout le monde
        if (e.type === 'chute' && ecoule - dernierRalenti > 55 && !plan) { dernierRalenti = ecoule; plan = { nom: 'ralenti', k: e.k, jusqua: e.t + 0.9, lent: 0.3, puis: coureurs.length === 1 && ecoule - dernierGros > 14 ? 'yeux' : null, mot: 'chute' }; }
        else if (e.type === 'chute' && ecoule - dernierGros > 22 && !plan) { dernierGros = ecoule; plan = { nom: 'attente', k: e.k, jusqua: e.t + 0.7, puis: 'yeux', mot: 'chute' }; }
        else if (e.type === 'presque' && ecoule - dernierRalenti > 48 && !plan) { dernierRalenti = ecoule; plan = { nom: 'ralenti', k: e.k, jusqua: e.t + 1, lent: 0.4, mot: 'presque' }; }
        else if (e.type === 'releve') souffler('releve');
      }
      if (plan && T >= plan.jusqua) {
        if (plan.mot) souffler(plan.mot);
        if (plan.puis === 'yeux') { dernierGros = ecoule; plan = { nom: 'yeux', k: plan.k, jusqua: T + 3.6, coupe: true }; } else plan = plan.nom === 'yeux' ? { nom: 'retour', jusqua: T + 0.05, coupe: true } : null;
      }
    }
    // le cadre : le titre et les mots vivent en haut, les créatures en dessous ; ce qu'on montre reste entier
    let cadreur = null, vedettes = [], gros = false, alterne = -1, depuisPlan = 0, signature = '';
    function zoneLibre(marge) {
      let h = 0;
      if (finTitre > 0 || T < 0.5) h = titre.offsetTop + titre.offsetHeight;
      else if (finMot > 0) h = mot.offsetTop + mot.offsetHeight;
      return { g: marge, d: marge, h: Math.max(marge, h ? h / H + 0.02 : 0), b: marge };
    }
    function planSeul(c, i, p) {                                          // plan de marche sur une créature : entière, pieds compris, avec de l'air devant elle
      const b = ML.plan.boite(c.f.plan), taille = Math.max(b.x1 - b.x0, b.y1 - b.y0), cadre = borne(taille * 1.75 + 5, 17, 30), salon = N.genre === 'salon', u = borne(T / (N.duree || 20), 0, 1);
      const ouv = N.genre === 'ouverture' || N.genre === 'fin', large = (salon ? 1.4 : 1) * (p ? cadre * 0.9 : cadre * (ouv ? 1.12 : 1.32)) * (1.1 - 0.2 * Math.sin(u * 2.6)), rase = n % 3 === 1;
      const devant = borne((c.vx || 0) * 0.9, -0.16 * large, 0.2 * large);
      return { x: c.A.etat.centre[0] + devant, y: (rase ? 3.4 : 3.8) + (salon ? Math.max(0, c.A.etat.centre[1] - 4) : 0), z: c.z, large, haut: salon ? 11 : rase ? 5 : 8 + 4 * u, cote: ((n + i) % 2 ? 1 : -1) * (13 - 20 * u) };
    }
    function cadrer(dt, coupe) {
      if (!coureurs.length) return;
      cadreur = cadreur || ML.cadreur(S);
      const p = port(), asp = W / Math.max(1, H), u = borne(T / (N.duree || 20), 0, 1);
      for (const c of coureurs) { const v = c.A.etat.vitesse || 0; c.vx = coupe ? 0 : (c.vx || 0) + (v - (c.vx || 0)) * Math.min(1, dt * 1.4); }
      depuisPlan += dt; gros = false;
      let but, pts, zone = zoneLibre(p ? 0.045 : 0.05), vite = 2.2;
      if (plan && plan.nom === 'yeux') {                                    // gros plan : les deux yeux entiers, toujours
        const i = coureurs[plan.k] ? plan.k : 0, c = coureurs[i];
        gros = true; vedettes = [i]; const oeil = cadreur.points(c.f, true); pts = oeil.concat(cadreur.points(c.f, false, null, 'corps')); zone = zoneLibre(0.09);   // les yeux, et le corps qui les porte : jamais tranché
        const cx = oeil.reduce((t, q) => t + q[0], 0) / (oeil.length || 1), cy = oeil.reduce((t, q) => t + q[1], 0) / (oeil.length || 1);
        but = { x: cx, y: cy - 0.3, z: c.z, large: p ? 11 : 16 - 1.6 * (1 - (plan.jusqua - T) / 3.6), haut: 6, cote: i % 2 ? 9 : -12 }; vite = 4;
      } else if (coureurs.length > 1) {
        const k = coureurs.length - 1, tous = []; for (const c of coureurs) tous.push(...cadreur.points(c.f));
        const xs = coureurs.map((c) => c.A.etat.centre[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2, v = coureurs.reduce((t, c) => t + c.vx, 0) / coureurs.length;
        const ensemble = { x: mid + borne(v * 0.8, -4, 5), y: p ? 1.5 : 2.6, z: coureurs[k].z / 2, large: (p ? 24 : 34 + k * 3) * (1.04 - 0.08 * u), haut: p ? 33 : 21 + 3 * Math.sin(u * 3), cote: -10 + 14 * u };
        const max = p ? 36 : 52, faut = cadreur.besoin(ensemble, tous, asp, zone), salut = N.genre === 'salut' && T > 3.5;
        // tout le monde tient : on les garde ensemble ; sinon on va franchement de l'un à l'autre
        if (alterne < 0 && (faut > max || salut)) { alterne = 0; depuisPlan = 0; }
        else if (alterne >= 0 && !salut && faut < max * 0.82 && depuisPlan > 3) alterne = -1;
        else if (alterne >= 0 && depuisPlan > (N.genre === 'salut' ? (N.duree - 3.5) / coureurs.length : 4)) { alterne = (alterne + 1) % coureurs.length; depuisPlan = 0; }
        if (alterne >= 0) { const c = coureurs[alterne]; vedettes = [alterne]; but = planSeul(c, alterne, p); pts = cadreur.points(c.f); }
        else { vedettes = coureurs.map((c, i) => i); but = ensemble; pts = tous; vite = 1.8; }
      } else { vedettes = [0]; but = planSeul(coureurs[0], 0, p); pts = cadreur.points(coureurs[0].f); vite = 2.4; }
      coureurs.forEach((c, i) => { c.f.visible = vedettes.includes(i); });
      const s = (gros ? 'y' : 'm') + vedettes.join(), franc = coupe || s !== signature || !!(plan && plan.coupe);
      signature = s; if (plan) plan.coupe = false;
      cadreur.viser(but, pts, { asp, dt, vite, coupe: franc, zone });
    }

    // ——————————————————————————————— la séance
    function seance() { liste = programme(); total = dureeTotale(); ecoule = 0; dernierRalenti = -30; dernierGros = -12; dernierMot = -10; monter(0); noir.classList.remove('la'); montrerTitre(); }
    function montrerTitre() { titre.classList.add('la'); mot.classList.remove('la'); finMot = 0; finTitre = ecoule + 5.5; }
    function suivant(direct) { if (direct) { monter(n + 1); noir.classList.remove('la'); montrerTitre(); return; } sortant = 0.75; noir.classList.add('la'); titre.classList.remove('la'); mot.classList.remove('la'); finTitre = 0; finMot = 0; }
    async function veiller(v) {
      try { if (v && !verrou && g.navigator.wakeLock) { verrou = await g.navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } else if (!v && verrou) { await verrou.release(); verrou = null; } } catch (e) { /* pas de veilleuse : tant pis */ }
    }
    const revenu = () => { if (actif && !document.hidden) veiller(true); };

    return {
      entrer() { actif = true; pause = false; noir.classList.add('la'); decor = S.decorId || 'table'; seance(); veiller(true); document.addEventListener('visibilitychange', revenu); },
      sortir() { actif = false; veiller(false); document.removeEventListener('visibilitychange', revenu); retirer(); if (copie) { copie.detruire(); copie = null; } if (decor !== 'table') { S.decor('table'); decor = 'table'; } titre.classList.remove('la'); mot.classList.remove('la'); noir.classList.remove('la'); S.ruban(false); },
      taille(l, h) { W = l; H = h; },
      image(t, dt) {
        if (!N) return; dt = Math.min(dt, 0.1);
        const pret = !attente && coureurs.every((c) => c.f.pret);
        if (pret && !pause) {
          ecoule += dt;
          if (sortant > 0) { sortant -= dt; if (sortant <= 0) { monter(n + 1 >= liste.length ? 0 : n + 1); if (n === 0) ecoule = 0; noir.classList.remove('la'); montrerTitre(); } }
          eclairer(T < 0.5 ? 10 : 5); regarder();
          const v = plan && plan.lent ? plan.lent : 1;
          T += Math.min(dt, 0.06) * v;
          const k = Math.floor(T / ML.pasFixe + 1e-6);
          coureurs.forEach((c) => {
            while (c.M.n < k) {
              c.M.pas();
              for (const q of c.M.contacts) if (q.neuf && q.sol && q.acteur && q.impulsion > 0.05) c.f.choc(q.piece, q.impulsion, q.x, q.y, q.glisse);
              if (ctx.son.actif()) ctx.son.contacts(c.M.contacts, (q) => borne((q.x - S.vue.x) / (S.vue.large * 0.5 || 20), -1, 1));
            }
          });
          if (N.genre === 'salon' && !N.arrive && coureurs[0].A.etat.centre[0] >= N.terrain.arrivee - 6) { N.arrive = 1; dernierMot = ecoule; mot.textContent = 'Le bouton de nacre.'; mot.classList.add('la'); finMot = ecoule + 4; }
          if (T >= N.duree && !sortant) suivant();
          if (finTitre && ecoule > finTitre) { titre.classList.remove('la'); finTitre = 0; }
          if (finMot && ecoule > finMot) { mot.classList.remove('la'); finMot = 0; }
        }
        const al = borne(T / ML.pasFixe - Math.floor(T / ML.pasFixe + 1e-6), 0, 1);
        for (const c of coureurs) {
          c.f.poses(c.A.precedentes, c.A.poses, pause ? 1 : al); c.f.humeur(c.A.humeur());
          const e = c.A.etat;
          if (!pause && ctx.son.actif()) { if (e.tombe && !c.tombe && coureurs.length < 3) ctx.son.souffle('depit', 0, 1); else if (e.moment === 'pousse' && c.moment === 'ramasse') ctx.son.souffle('effort', 0, 1); }
          c.tombe = e.tombe; c.moment = e.moment;
        }
        cadrer(dt);
        if (copie && coureurs[0]) { const c = coureurs[0], D = S.decorActif; copie.maj(c.A.objets, S.vue.x, S.vue.large); const v = N.terrain.objets.find((q) => q.sorte === 'courant'); if (v && D.souffle) D.souffle(ML.parcours.vent(v, c.M.t)); }
      },
      pointeur(type, e, x, y) { if (type !== 'bas') return; const t = S.toucher(x, y); if (t) t.figurine.regard.cligne(); else montrerTitre(); },
      actions() { return [
        { id: 'pause', nom: pause ? 'Reprendre' : 'Pause', faire: () => { pause = !pause; veiller(!pause); } },
        { id: 'suivant', nom: 'Numéro suivant', faire: () => suivant(true) },
        { id: 'debut', nom: 'Depuis le début', faire: () => { pause = false; seance(); } }]; },
      voir(id) { if (id === 'suivant') suivant(true); else if (typeof id === 'number') { monter(id); noir.classList.remove('la'); montrerTitre(); } else if (id === 'yeux') { plan = { nom: 'yeux', k: 0, jusqua: T + 3.6, coupe: true }; cadrer(0, true); } },
      etat: () => ({ vedettes: vedettes.slice(), gros, n, total: liste.length, minutes: +(total / 60).toFixed(1), titre: N && N.titre, T: +T.toFixed(2), plan: plan && plan.nom, evenements: evenements.length, types: evenements.map((e) => e.type + '@' + e.t.toFixed(1)).slice(0, 8), liste: liste.map((q) => q.titre + ' [' + q.duree + ']') }),
    };
  }
  ML.vues = ML.vues || {};
  ML.vues.cinema = { id: 'cinema', nom: 'Le cinéma', creer };
})(typeof window !== 'undefined' ? window : globalThis);
