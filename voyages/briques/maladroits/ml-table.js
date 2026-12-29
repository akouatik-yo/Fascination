/* Les maladroits — ml-table.js : la table. Le galet seul, puis sa fratrie de huit sur huit pistes, les parents qu'on choisit, les générations.
 *  Vue « table » de la coquille. ctx.aller('table', données) : { plan } (une créature de l'atelier), { id } (un pensionnaire) ou rien.
 *  Rien n'est joué d'avance : chaque petit est la commande réellement essayée par la lignée (même monde, même pas, même graine). */
(function (g) {
  'use strict';
  const ML = (g.ML = g.ML || {});
  ML.vues = ML.vues || {};
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const RANG_PARENT = 8, BAS = 138, HAUT = 26, BAS_L = 140, HAUT_L = 80, LARGE_PISTE = 14.5, ENTRE = 44;
  const el = (balise, classe, texte) => { const e = document.createElement(balise); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; };
  const cmd = (c) => (c && c.commande) || c;
  const cm = (x) => Math.round(x) + ' cm';
  const parcours = (x) => (x <= -1.5 ? 'recul de ' + cm(-x) : cm(Math.max(0, x)));

  // une façon de se tenir tranquille : la même posture, sans le mouvement ni les reprises
  const calmer = (c) => { if (!c) return c; const q = ML.copie(c); for (const k in q.liens) { const l = q.liens[k]; l.ampl = 0; l.contact = 0; l.pench = 0; l.elan = 0; } if (q.reflexes && q.reflexes.reprise) q.reflexes.reprise.patience = 1e9; return q; };

  ML.vues.table = {
    id: 'table', nom: 'La table',
    creer(ctx) {
      const S = ctx.scene, son = ctx.son, M = ctx.memoire, R = ctx.reglages;
      const ligne = el('div', 'ml-ligne'), etiq = el('div', 'ml-etiquettes'), tiroir = el('div', 'ml-tiroir');
      tiroir.hidden = true; ctx.hote.append(etiq, ligne, tiroir);

      let P = null, L = null, recordCm = 0, assistes = false;
      let T = [], phase = 'rien', tp = 0, vite = 1, portee = null, promesse = null, jeton = 0, choisis = new Set(), calmeDepuis = 0, touche = false, idee = null, simT = 0, passer10 = null, champion = null;
      const prises = new Map();
      let ECART = 7.5; // largeur d'une piste en portrait : les longs corps ont besoin de plus de place
      let entre = ENTRE, resultats = null, avecParent = false; // en paysage : écart entre les deux lignes de départ
      const paysage = () => { const [l, h] = ctx.taille(); return l / h >= 0.9; };
      // paysage : deux colonnes de quatre pistes, côte à côte ; portrait : huit pistes empilées
      const placeDe = (r, n, aspect) => (aspect < 0.9 ? [0, r === RANG_PARENT ? ECART * 1.25 : -r * ECART] : r === RANG_PARENT ? [0, LARGE_PISTE] : [r > 3 ? entre : 0, -(r % 4) * LARGE_PISTE]);
      const colonne = (e) => (paysage() && e.rang !== RANG_PARENT && e.rang > 3 ? entre : 0);
      function tracer() {
        if (paysage()) { S.pistes(4, LARGE_PISTE, 0, 0, entre); S.ruban(true, LARGE_PISTE * 0.5 + (avecParent ? LARGE_PISTE : 0), entre); S.camera({ bas: BAS_L, dessus: HAUT_L, departs: [0, entre] }); }
        else { S.pistes(8, ECART, 0, 0); S.ruban(true, ECART * 0.55 + (avecParent ? ECART * 1.25 : 0)); S.camera({ bas: BAS, dessus: HAUT, departs: [0] }); }
      }
      // l'écart entre colonnes suit ce que la portée va réellement parcourir (pour que personne n'entre chez le voisin) : du cadrage, rien d'autre
      function ecarter(ind) { let av = 0, ar = 0; ind.forEach((i, k) => { const d = (i.mesures && i.mesures.distance) || 0; if (k < 4) av = Math.max(av, d); else ar = Math.max(ar, -d); }); entre = borne(av + ar + 14, ENTRE, 72); }
      const largeur = (plan) => { let x0 = 0, x1 = 0; for (const p of plan.pieces) { const r = Math.abs(Math.cos(p.a || 0)) * p.l / 2 + Math.abs(Math.sin(p.a || 0)) * p.h / 2; x0 = Math.min(x0, p.x - r); x1 = Math.max(x1, p.x + r); } return x1 - x0; };

      // ——————————————————————————— qui est sur la table
      const sujets = () => ML.pensionnaires.map((p) => { const q = ML.pensionnaire(p.id) || p; return { cle: q.id, nom: q.nom, phrase: q.phrase, plan: q.plan, etapes: q.etapes, graine: q.graine || q.plan.graine || 7 }; })
        .concat((M.creatures || []).filter((c) => c && c.pieces).map((c, i) => ({ cle: 'atelier-' + (c.id || i), nom: c.nom || 'Ta créature', plan: c, graine: c.graine || ML.graineDe(c.nom || 'x') })));
      const sujet = (cle) => sujets().find((s) => s.cle === cle) || sujets()[0];
      const nomFamille = () => P.nom;

      function lignee() {
        const j = M.famille(nomFamille());
        if (j && j.plan && JSON.stringify(j.plan) === JSON.stringify(P.plan)) { try { const l = ML.lignee.depuis(j); recordCm = j.recordCm || 0; return l; } catch (e) { console.error(e); } }
        // la famille gardée d'un corps qui a changé depuis (l'accordéon) reste dans la mémoire, sous un autre nom
        if (j && j.plan && P.cle === 'accordeon' && JSON.stringify(j.plan) !== JSON.stringify(P.plan)) { try { M.garder(Object.assign({}, j, { nom: j.nom + ' d’avant', cle: 'accordeon-avant' })); } catch (e) { console.error(e); } }
        recordCm = 0;
        const base = P.etapes && P.etapes.premiere && P.etapes.premiere.map(cmd);
        return ML.lignee(P.plan, { graine: (P.graine || 7) >>> 0, nom: nomFamille(), base: base && base.length ? base : undefined, varier: !!R.varier });
      }
      function garder() { if (!L || !L.gen) return; const j = L.exporter(); j.nom = nomFamille(); j.recordCm = recordCm; j.cle = P.cle; M.garder(j); }

      // ——————————————————————————— la troupe
      function vider() {
        for (const [, p] of prises) p.e.m.lacher(p.n); prises.clear();
        for (const e of T) { S.retirer(e.f); e.tag.remove(); } T = []; idee = null;
      }
      function entree(monde, ind, rang, o) {
        const plan = (ind && ind.plan) || P.plan, a = monde.poser(plan, cmd(ind));
        const teinte = ML.figurines.ORDRE[(o.index == null ? rang : o.index) % ML.figurines.ORDRE.length];
        const f = S.ajouter(plan, Object.assign({ rang, index: rang, teinte, graine: (ind && ind.graine) || undefined }, o));
        const tag = el('button', 'ml-etiq'); tag.type = 'button'; tag.hidden = true; etiq.append(tag);
        const e = { m: monde, a, f, ind, rang, tag, reste: 0, chute: 0, attente: 0, pose: true, moment: 'souffle', tombe: false, x0: a.etat.centre[0], ref: null, repos: 0, dist: 0, parent: !!o.parent, texte: '' };
        tag.onclick = () => choisir(e);
        T.push(e); return e;
      }
      const monde = () => ML.monde((L && L.terrain) || ML.terrains.table, 1);
      const enfants = () => T.filter((e) => !e.parent);

      function solo() {
        vider(); phase = 'solo'; tp = 0; vite = 1; S.pistes(0); S.ruban(false); S.craies = true; S.placement(null);
        const e = P.etapes, c = e && (e.ouverture || (e.premiere && e.premiere[0]));
        entree(monde(), { plan: P.plan, commande: cmd(c) || ML.commande.neuve(P.plan, (P.graine || 7) >>> 0) }, 0, { vedette: true, teinte: undefined });
        S.camera({ mode: 'libre' }); S.camera({ mode: 'vedette', coupe: 1, bas: paysage() ? 170 : 90, dessus: 0 });
        ligne.textContent = ''; ctx.actualiser();
      }

      // une portée entre en scène : huit pistes, et devant eux celui ou celle dont ils naissent
      function naissance(nes, gen, parent) {
        vider(); ECART = borne(largeur(P.plan) * 0.7, 7.5, 10.5); avecParent = !!parent; entre = ENTRE; if (nes[0] && nes[0].mesures) ecarter(nes); resultats = null; S.placement(placeDe); S.craies = false;
        const m = monde(); simT = 0; choisis = new Set(); touche = false; assistes = false;
        nes.forEach((ind, k) => { const e = entree(m, ind, k, { index: k }); e.attente = 0.2 + k * 0.12; e.chute = 1; e.f.visible = false; });
        champion = null;
        if (parent) { const e = entree(monde(), parent, RANG_PARENT, { index: parent.place || 0, parent: true }); e.texte = 'leur parent'; champion = e; }
        phase = 'images'; tp = 0; portee = { nes, gen };
        S.camera({ mode: 'libre' }); S.camera({ mode: 'fratrie', coupe: 1 }); tracer(); S.camera({ x: null, z: null, large: null });
        direLigne(); ctx.actualiser();
      }

      function nouvellePortee() {
        const moi = ++jeton; L.varier = !!R.varier; L.annuler();
        const parent = () => (L.parents && L.parents[0]) || null;
        promesse = L.generation().then((ind) => { if (moi !== jeton) return null; resultats = ind; return ind; }, (e) => { if (e.message !== 'annule') { console.error(e); ctx.message('Le calcul s’est arrêté.'); } return null; });
        const q = L.enCours;
        if (!q) return; // déjà reçue (ne devrait pas arriver)
        naissance(q.nes, q.gen, q.gen > 1 ? (q.parents && q.parents[0]) || parent() : null);
      }
      function noterRecord(ind) { for (const i of ind) if (i.mesures && i.mesures.distance > recordCm) recordCm = i.mesures.distance; }

      async function passer(n) {
        if (!L) return;
        const moi = ++jeton; if (phase === 'calme' && choisis.size) L.choisir([...choisis]); else if (phase !== 'calme') L.choisir(null);
        L.annuler(); L.varier = !!R.varier; phase = 'passer'; passer10 = { fait: 0, n }; for (const e of enfants()) { e.a.changer(calmer(e.a.commande)); e.tag.hidden = true; } ctx.actualiser();
        for (let k = 0; k < n; k++) {
          ligne.textContent = P.nom + ' · génération ' + (L.gen + 1) + ' s’essaie, sans qu’on regarde…';
          try { const ind = await L.generation(); if (moi !== jeton) return; noterRecord(ind); passer10.fait = k + 1; } catch (e) { if (e.message !== 'annule') { console.error(e); ctx.message('Le calcul s’est arrêté.'); } return; }
        }
        garder(); passer10 = null; promesse = Promise.resolve(L.individus);
        naissance(L.individus, L.gen, L.parents[0] || null);
        ctx.message('Dix générations plus tard.');
      }
      function arreterPassage() { jeton++; L.annuler(); passer10 = null; promesse = Promise.resolve(L.individus); if (L.gen) naissance(L.individus, L.gen, L.parents[0] || null); else solo(); }

      // ——————————————————————————— les essais
      function finEssai() {
        phase = 'calme'; tp = 0; calmeDepuis = 0; touche = false; S.camera({ x: null, z: null, large: null, vite: 2 });
        for (const e of T) { e.dist = e.a.mesures.distance; e.a.changer(calmer(e.a.commande)); }
        if (champion) champion.texte = 'leur parent';
        direLigne(); ctx.actualiser();
        const moi = jeton;
        (promesse || Promise.resolve(null)).then((ind) => {
          if (moi !== jeton || !ind) return;
          noterRecord(L.individus); garder(); direLigne(); const best = L.individus.reduce((a, b) => (b.note > a.note ? b : a));
          for (const e of enfants()) e.doue = e.ind && e.ind.id === best.id;
          if (L.idees.length && L.idees[L.idees.length - 1].gen === L.gen) { const q = enfants().find((e) => e.ind.id === L.idees[L.idees.length - 1].id); if (q) { q.doue = true; son.souffle('joie', 0, 6); ctx.message('Quelque chose vient de changer.'); } }
          ctx.actualiser();
        });
      }
      function suite() {
        if (g.MENU && g.MENU.reussir) g.MENU.reussir('table');
        if (phase !== 'calme' || !L) return;
        const moi = jeton; phase = 'attente'; ctx.actualiser();
        (promesse || Promise.resolve(null)).then((ind) => {
          if (moi !== jeton || phase !== 'attente') return;
          if (ind) L.choisir(choisis.size ? [...choisis] : null);
          nouvellePortee();
        });
      }
      function choisir(e) {
        if (phase !== 'calme' || e.parent || !e.ind) return;
        if (choisis.has(e.ind.id)) choisis.delete(e.ind.id); else choisis.add(e.ind.id);
        touche = true; calmeDepuis = 0; e.f.regard.cligne(); son.ui(); ctx.actualiser();
      }

      // ——————————————————————————— le tiroir des pensionnaires
      const vignettes = new Map(); let pret = 0;
      const vignette = (s) => { let v = vignettes.get(s.cle); if (!v) { v = ML.vignette(s.plan, 84, { large: 110 }); v.pret.catch(() => {}); vignettes.set(s.cle, v); } return v; };
      function montrerTiroir() {
        if (!tiroir.hidden) { tiroir.hidden = true; return; }
        tiroir.replaceChildren(el('h2', null, 'Qui vient sur la table ?'));
        const grille = el('div', 'ml-grille'); tiroir.append(grille);
        for (const s of sujets()) { const b = el('button', P && s.cle === P.cle ? 'ici' : ''); b.type = 'button'; b.append(vignette(s), el('span', null, s.nom)); b.title = s.phrase || ''; b.onclick = () => { tiroir.hidden = true; changer(s); }; grille.append(b); }
        const f = el('button', 'ml-fermer', 'Fermer'); f.type = 'button'; f.onclick = () => { tiroir.hidden = true; }; tiroir.append(f);
        tiroir.hidden = false;
      }
      // une démarche apprise avant la physique actuelle (sans le repère `moteur: 2`) se rejoue, mais mérite qu'on réapprenne
      let bReapprendre = null;
      const retirerOffre = () => { if (bReapprendre) { bReapprendre.remove(); bReapprendre = null; } };
      function proposer() {
        retirerOffre();
        if (!L.individus.some((i) => i.commande && i.commande.moteur !== 2)) return;
        ctx.message('Le monde a changé depuis leur dernière leçon : ils peuvent réapprendre.', 6);
        const b = (bReapprendre = document.createElement('button')); b.type = 'button'; b.textContent = 'Réapprendre';
        b.style.cssText = 'position:absolute;left:50%;top:64px;transform:translateX(-50%);min-height:44px;padding:8px 20px;border-radius:22px;border:1px solid #d9b98a88;background:#2b1a0ef2;color:#f6e7c4;font:inherit;pointer-events:auto;z-index:4';
        b.onclick = () => { son.ui(); retirerOffre(); const base = L.individus.map((i) => i.commande); jeton++; L.annuler(); passer10 = null; L = ML.lignee(P.plan, { graine: (P.graine || 7) >>> 0, nom: nomFamille(), base, varier: !!R.varier }); recordCm = 0; nouvellePortee(); };
        ctx.hote.append(b);
      }

      function changer(s) {
        retirerOffre();
        jeton++; if (L) { L.annuler(); garder(); } passer10 = null; L = null; promesse = null;
        P = s; R.dernier = s.cle; M.sauver(); solo(); ctx.message(s.phrase ? s.nom + '. ' + s.phrase : s.nom);
      }
      function voirFratrie() {
        if (!L) L = lignee();
        if (L.gen) { // une famille gardée : on la retrouve où elle en était
          promesse = Promise.resolve(L.individus); jeton++; naissance(L.individus, L.gen, L.parents[0] || null); ctx.message('Sa famille t’attendait : génération ' + L.gen + '.');
          proposer();
        } else nouvellePortee();
      }

      // ——————————————————————————— la ligne discrète
      let dernierTexte = 0;
      function direLigne() {
        if (phase === 'solo' || phase === 'rien' || phase === 'passer' || !portee) return;
        const seuls = enfants().filter((e) => !e.a.assiste), loin = Math.max(0, ...seuls.map((e) => (phase === 'calme' || phase === 'attente' ? e.dist : e.a.mesures.distance)));
        ligne.textContent = P.nom + ' · génération ' + portee.gen + ' · la plus loin : ' + cm(loin) + (recordCm >= 1 ? ' · record : ' + cm(Math.max(recordCm, loin)) : '');
      }

      function etiquettes() {
        const [l, h] = ctx.taille(), corps = [], poses = [], fond = h - (paysage() ? 132 : 128);
        const touche = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
        for (const e of T) if (e.f.visible && e.f.pret) { const c = S.cadreEcran(e.f); e.cadre = c; corps.push({ x0: c.x0 + 3, x1: c.x1 - 3, y0: c.y0 + 3, y1: c.y1 - 3 }); } else e.cadre = null;
        for (const e of T) {
          let texte = '', classe = 'ml-etiq';
          if (phase === 'calme' || phase === 'attente') { texte = e.parent ? 'leur parent' : parcours(e.dist); if (e.doue) { texte += ' · la plus douée'; classe += ' doue'; } if (e.ind && choisis.has(e.ind.id)) classe += ' choisi'; if (e.a.assiste) texte += ' · aidée'; }
          else if (phase === 'essai' || phase === 'arrivee') { if (e.parent) texte = idee ? '' : 'leur parent'; else if (e === idee) { texte = 'une idée !'; classe += ' doue'; } else if (e.a.assiste) texte = 'aidée'; }
          if (!texte || !e.cadre) { if (!e.tag.hidden) e.tag.hidden = true; continue; }
          if (e.tag.textContent !== texte || e.tag.className !== classe) { e.tag.textContent = texte; e.tag.className = classe; e.large = 0; }
          if (!e.large) { e.tag.hidden = false; e.large = e.tag.offsetWidth; e.hautTag = e.tag.offsetHeight; }
          const c = e.cadre, w = e.large, ht = e.hautTag || 26, my = c.y0 + (c.y1 - c.y0) * 0.62 - ht / 2, mx = (c.x0 + c.x1) / 2 - w / 2;
          let place = null;
          for (const [x, y] of [[c.x1 + 2, my], [c.x0 - w - 2, my], [mx, c.y1 - 2], [mx, c.y0 - ht + 2], [c.x1 + 2, c.y1 - ht], [c.x0 - w - 2, c.y1 - ht], [c.x1 + 2, c.y0], [c.x0 - w - 2, c.y0]]) {
            const r = { x0: x, x1: x + w, y0: y, y1: y + ht };
            if (r.x0 >= 4 && r.x1 <= l - 4 && r.y0 >= 58 && r.y1 <= fond && !corps.some((q) => touche(r, q)) && !poses.some((q) => touche(r, q))) { place = r; break; }
          }
          e.tag.hidden = !place; if (!place) continue;
          poses.push(place); e.tag.style.transform = 'translate(' + place.x0.toFixed(0) + 'px,' + place.y0.toFixed(0) + 'px)';
        }
      }

      // ——————————————————————————— une image
      let buf = new Float32Array(64);
      const panDe = (x) => borne((x - S.vue.x) / Math.max(8, S.vue.large * 0.5), -0.8, 0.8);
      function avancer(m, dt, liste) {
        m.reste = (m.reste || 0) + dt; let n = 0; const pas = ML.pasFixe;
        // pendant l'essai, les petits font exactement le nombre de pas de l'essai noté : pas un de plus
        const fin = phase === 'essai' && liste[0] && !liste[0].parent ? Math.round(((L && L.duree) || 12) / pas) : Infinity;
        while (m.reste >= pas && n < 50 && (m.faits || 0) < fin) {
          m.pas(); m.faits = (m.faits || 0) + 1; m.reste -= pas; n++;
          if (m.contacts.length) {
            son.contacts(m.contacts, (c) => panDe(c.x));
            for (const c of m.contacts) if (c.neuf && c.sol && c.acteur && c.impulsion > 0.05) { const e = liste.find((q) => q.a === c.acteur); if (e) e.f.choc(c.piece, c.impulsion, c.x, c.y, c.glisse); }
          }
        }
        if (m.reste > pas * 2) m.reste = 0;
      }
      function bouger(dt, t) {
        const mondes = new Map(), attendent = new Set();
        for (const e of T) if (e.chute) attendent.add(e.m); // la physique d'une portée ne part qu'une fois tout le monde posé
        for (const e of T) { if (e.chute || attendent.has(e.m)) continue; let l = mondes.get(e.m); if (!l) mondes.set(e.m, (l = [])); l.push(e); }
        for (const [m, l] of mondes) avancer(m, dt, l);
        for (const e of T) {
          if (e.chute || attendent.has(e.m)) continue;
          const a = e.a, al = borne((e.m.reste || 0) / ML.pasFixe, 0, 1);
          e.f.poses(a.precedentes, a.poses, al); e.f.humeur(a.humeur());
          // les petits bruits de bouche : quand il se ramasse pour repartir, et quand il tombe
          const et = a.etat;
          if (et.moment !== e.moment) { if (et.moment === 'pousse' && e.moment === 'ramasse' && Math.random() < 0.55) son.souffle('effort', panDe(et.centre[0]), e.f.plan.pieces[0].l); e.moment = et.moment; }
          if (et.tombe !== e.tombe) { if (et.tombe && phase !== 'calme' && Math.random() < 0.5) son.souffle('depit', panDe(et.centre[0]), e.f.plan.pieces[0].l); e.tombe = et.tombe; }
        }
      }

      // la chute d'entrée : ils tombent sur la ligne de départ (avant l'essai, la physique n'a pas commencé)
      function chutes(dt) {
        let reste = 0;
        for (const e of enfants()) {
          if (!e.chute) continue;
          e.attente -= dt; if (e.attente > 0) { reste++; continue; }
          e.f.visible = true; e.tc = (e.tc || 0) + dt;
          const H = 13, tS = Math.sqrt(H / 60), u = e.tc - tS, y = e.tc < tS ? H - 60 * e.tc * e.tc : u < 0.24 ? 0.9 * Math.sin((u / 0.24) * Math.PI) : 0;
          if (e.tc >= tS && !e.atterri) { e.atterri = true; son.choc(e.f.plan.pieces[0].matiere, 'bois', 0.45, panDe(e.a.etat.centre[0])); S.bouffee(e.f, 0, 0.1, 0.35); e.f.choc(e.f.plan.pieces[0].id, 8); }
          const n = e.a.poses.length; if (buf.length < n) buf = new Float32Array(n * 2);
          for (let i = 0; i < n; i++) buf[i] = e.a.poses[i] + (i % 3 === 1 ? y : 0);
          e.f.poses(buf, buf, 1);
          if (e.tc >= tS + 0.24) { e.chute = 0; e.f.poses(e.a.precedentes, e.a.poses, 1); } else reste++;
        }
        return reste;
      }

      function essai(dt) {
        simT += dt;
        let tousBloques = simT > 6;
        for (const e of enfants()) {
          const x = e.a.etat.centre[0], th = e.a.etat.penche;
          if (!e.ref || Math.abs(x - e.ref[0]) > 0.7 || Math.abs(th - e.ref[1]) > 0.3) { e.ref = [x, th]; e.repos = simT; }
          if (simT - e.repos < 3 || e.a.tenu) tousBloques = false;
        }
        // le premier plan suit celui qui a une idée : nettement la meilleure NOTE en cours, et le corps porté (une roulade sur le dos n'en est pas une)
        const porte = (e) => { const m = e.a.mesures, E = e.a.etat; return !e.a.assiste && !E.tombe && (P.plan.rampe || (Math.abs(E.penche) < 0.65 && E.hauteur > 0.62 && m.dresse > 0.4 * m.duree && E.debout > 0.5)) && m.marchee > 5; };
        const tient = (e) => !e.a.etat.tombe && (P.plan.rampe || Math.abs(e.a.etat.penche) < 1); // ensuite, on ne le lâche que s'il tombe pour de bon
        if (simT > 5 && !idee && simT < 9.5 && portee.gen > 1) {
          const notes = enfants().map((e) => { e.a.mesures.masse = e.a.masse; return { e, n: ML.noter(e.a.mesures, e.a.plan).note }; }).sort((a, b) => b.n - a.n), med = notes[notes.length >> 1].n, q = notes.find((o) => porte(o.e));
          if (q && q === notes[0] && q.n > Math.max(8, med * 1.4 + 5)) { idee = q.e; idee.chancelle = 0; }
        }
        if (idee) { idee.chancelle = tient(idee) ? 0 : idee.chancelle + dt; if (idee.chancelle > 1.5) { idee = null; S.camera({ x: null, z: null, large: null, vite: 1.8 }); } }
        if (idee) { const z = paysage() ? -(idee.rang % 4) * LARGE_PISTE : -idee.rang * ECART, x = idee.a.etat.centre[0] + colonne(idee); S.camera({ x: x - 1, z, large: paysage() ? 38 : 24, vite: 1.4 }); }
        const q = enfants()[0]; if ((q && (q.m.faits || 0) >= Math.round(((L && L.duree) || 12) / ML.pasFixe)) || (tousBloques && !prises.size)) finEssai();
      }

      // ——————————————————————————— les doigts
      let geste = null;
      function pointeur(type, ev, x, y) {
        if (type === 'bas') {
          tiroir.hidden = true;
          const h = S.toucher(x, y); if (!h) return; const e = T.find((q) => q.f === h.figurine); if (!e || e.chute) return;
          geste = { id: ev.pointerId, e, piece: h.piece, x, y, pris: false }; return;
        }
        const p = prises.get(ev.pointerId);
        if (type === 'bouge') {
          if (geste && geste.id === ev.pointerId && !geste.pris && Math.hypot(x - geste.x, y - geste.y) > 9) {
            const e = geste.e, q = S.plan(e.f, geste.x, geste.y), n = e.m.saisir(e.a, geste.piece, q.x, Math.max(0, q.y));
            if (n != null && n !== false) { prises.set(ev.pointerId, { e, n }); geste.pris = true; son.souffle('effort', panDe(q.x), e.f.plan.pieces[0].l); }
          }
          const r = prises.get(ev.pointerId); if (r) { const q = S.plan(r.e.f, x, y); r.e.m.bouger(q.x, Math.max(0, q.y), r.n); r.e.f.regard.cligne && 0; }
          return;
        }
        if (p) { p.e.m.lacher(p.n); prises.delete(ev.pointerId); } else if (type === 'haut' && geste && geste.id === ev.pointerId) { geste.e.f.regard.cligne(); choisir(geste.e); }
        geste = null;
      }

      // ——————————————————————————— la vue
      const vue = {
        entrer(d) {
          d = d || {};
          if (d.plan) { const c = d.plan; const s = { cle: 'atelier-' + (c.id || 'neuf'), nom: c.nom || 'Ta créature', plan: c, graine: c.graine || ML.graineDe(c.nom || 'x') }; changer(s); return; }
          if (d.id) { changer(sujet(d.id)); return; }
          if (!P) { P = sujet('galet'); solo(); return; } // à l'ouverture : toujours le galet
          if (L && L.gen) { promesse = Promise.resolve(L.individus); jeton++; naissance(L.individus, L.gen, L.parents[0] || null); } else solo();
        },
        sortir() { retirerOffre(); jeton++; if (L) { L.annuler(); if (L.gen) garder(); } passer10 = null; tiroir.hidden = true; vider(); S.placement(null); S.pistes(0); S.ruban(false); S.craies = true; },
        taille() {},
        pointeur,
        voir(id) { changer(sujet(id)); },
        image(t, dt) {
          tp += dt;
          const v = dt * vite;
          if (phase === 'solo') { bouger(v, t); if (tp > 24 && !prises.size) voirFratrie(); }
          else if (phase === 'images') {
            for (const e of T) { e.f.humeur(e.a.humeur()); if (e.chute) e.f.visible = false; }
            if (champion) bouger(v, t);
            const connu = resultats || (enfants()[0] && enfants()[0].ind.mesures ? enfants().map((e) => e.ind) : null);
            if ((connu && T.every((e) => e.f.pret || !e.f.promesse)) || tp > 4) { if (connu) { ecarter(connu); tracer(); } phase = 'arrivee'; tp = 0; }
          } else if (phase === 'arrivee') { const n = chutes(v > dt * 2 ? v * 0.6 : dt); bouger(v, t); if (!n && tp > 0.5) { phase = 'essai'; tp = 0; simT = 0; } }
          else if (phase === 'essai') { bouger(v, t); essai(v); }
          else if (phase === 'calme') {
            bouger(dt, t); calmeDepuis += dt;
            if (tp > 1 && R.auto !== false && !prises.size && calmeDepuis > (touche ? 12 : 4) && tiroir.hidden) suite();
          } else if (T.length) bouger(dt, t);
          etiquettes();
          if (t - dernierTexte > 0.25 || t < dernierTexte) { dernierTexte = t; direLigne(); }
          // au calme, on prépare les portraits du tiroir, un à la fois
          if ((phase === 'calme' || (phase === 'solo' && tp > 6)) && pret < 40) { const l = sujets(); if (pret < l.length) { const s = l[pret]; if (!vue.occupe) { vue.occupe = true; pret++; vignette(s).pret.then(() => { vue.occupe = false; }, () => { vue.occupe = false; }); } } }
        },
        actions() {
          const vit = { id: 'vite', nom: 'Vite ×4', actif: vite > 1, faire() { vite = vite > 1 ? 1 : 4; } };
          const dix = { id: 'dix', nom: 'Passer 10 générations', faire() { if (!L) { L = lignee(); } passer(10); } };
          const qui = { id: 'qui', nom: 'Pensionnaires', faire: montrerTiroir };
          if (phase === 'solo') return [{ id: 'fratrie', nom: 'Voir sa fratrie', actif: true, faire: voirFratrie }, qui];
          if (phase === 'passer') return [{ id: 'stop', nom: 'Arrêter', faire: arreterPassage }];
          if (phase === 'calme') return [choisis.size ? { id: 'suite', nom: choisis.size > 1 ? 'Ces ' + choisis.size + ' parents-là' : 'Ce parent-là', actif: true, faire: suite } : { id: 'suite', nom: 'Les petits suivants', faire: suite }, vit, dix, qui];
          return [vit, dix, qui];
        },
        // pour les essais
        etat: () => ({ phase, tp, simT, gen: portee && portee.gen, recordCm, vite, choisis: choisis.size, idee: idee ? idee.rang : null, T: T.map((e) => ({ rang: e.rang, parent: e.parent, chute: e.chute, x: e.a.etat.centre[0], d: e.a.mesures.distance, fin: e.dist, moment: e.a.etat.moment })), sujet: P && P.cle }),
        forcer: { fratrie: voirFratrie, suite, passer, tiroir: montrerTiroir, fin: finEssai, changer: (id) => changer(sujet(id)) },
      };
      return vue;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
