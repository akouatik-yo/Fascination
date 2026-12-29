/* Les maladroits — ml-salon.js : la grande traversée (la vue « salon »), le Grand Prix, l'entraînement sur un passage, le salon à réarranger.
 *
 *  ML.salon.theatre(scene, { parcours|terrain, coureurs:[{ plan, commande, nom, index?, teinte? }], ecart?, son?, patience?, duree? }) → H   (sert aussi au petit cinéma ; le décor « salon » doit être posé)
 *    H.avancer(dt)          la vraie course, en temps réel (pas fixes) ; chacun a SA copie du salon, même départ, mêmes souffles, aucune aide
 *    H.rejouer(tPar)        repose ce qui a été enregistré : un temps par coureur (tableau) ou le même pour tous ; contacts et objets de cet instant
 *    H.image()              figurines, obstacles, brins couchés · H.camera({ mode:'suivre'|'tous'|'entiere'|'cote', qui, dt, large?, coupe? })
 *    H.coureurs[i] → { nom, acteur, figurine, suivi (voir ML.parcours.suivi), z, fini, abandon } · H.fini · H.classement() → [i…] · H.tete() → i · H.moments [{ t, i, genre, passage? }] · H.detruire()
 *  ML.salon.champions() → [{ id, nom, plan, commande, graine, gen, temps }] : ceux qui ont réellement appris la traversée (ml-acquis-salon.js)
 *  ML.vues.salon : entrer({ plan?, commande?, nom?, coureurs?, prix? })
 *
 *  Rien n'aide les coureurs. Celui qui arrive, ou qui n'avance plus depuis longtemps, cesse simplement de forcer (commande vide) : il s'assoit. */
(function (g) {
  'use strict';
  const ML = (g.ML = g.ML || {}), P = ML.parcours;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), el = (b, c, t) => { const e = document.createElement(b); if (c) e.className = c; if (t != null) e.textContent = t; return e; };
  const cm = (x) => Math.max(0, Math.round(x)) + ' cm', sec = (t) => (t < 60 ? Math.round(t) + ' s' : Math.floor(t / 60) + ' min ' + String(Math.round(t % 60)).padStart(2, '0'));
  const salon = (ML.salon = ML.salon || {});
  salon.champions = () => (ML.acquisSalon ? ML.acquisSalon.map((c) => Object.assign({ plan: (ML.pensionnaire(c.id) || {}).plan }, c)).filter((c) => c.plan) : []);

  // ————————————————————————————————————————————————————————————————————————————————————— une course
  salon.theatre = function (scene, o) {
    const T = o.terrain || P.terrain(o.parcours || P.decouverte()), D = scene.decorActif, n = o.coureurs.length, ecart = o.ecart || (n > 1 ? 11 : 11), DT = ML.pasFixe, patience = o.patience || 14, dureeMax = o.duree || 200;
    const M = ML.monde(T, 1), son = o.son || null, H = { terrain: T, monde: M, coureurs: [], moments: [], t: 0, fini: false, assiste: false, ecart };
    D.terrain(T, { pistes: n, ecart }); scene.craies = false;
    const large = n > 1 ? Math.min(9.6, ecart * 0.86) : 11.5;
    o.coureurs.forEach((c, i) => {
      const A = M.poser(c.plan, c.commande, T.depart || 0), z = -i * ecart, f = scene.ajouter(c.plan, { rang: i, vedette: i === 0, index: c.index == null ? i : c.index, teinte: c.teinte });
      f.zLibre = z; f.xLibre = 0; f.poses(A.poses, A.poses, 1);
      H.coureurs.push({ i, nom: c.nom, coureur: c, acteur: A, figurine: f, z, suivi: P.suivi(T), copie: D.copie(T, z, i, { large }), fini: false, abandon: false, vx: 0, xs: A.etat.centre[0], bas: 0, moment: '', chutes: 0, releves: 0, pr: [] });
    });
    // l'enregistrement : trente images par seconde, borné par la durée de la course
    const tailles = H.coureurs.map((c) => [c.acteur.poses.length, c.acteur.objets.length * 4]), total = tailles.reduce((s, t) => s + t[0] + t[1], 0), bande = [], CAD = 4; let reste = 0;
    const noter = () => { if (bande.length > 30 * (dureeMax + 20)) return; const a = new Float32Array(total); let k = 0; for (const c of H.coureurs) { a.set(c.acteur.poses, k); k += c.acteur.poses.length; for (const v of c.acteur.objets) { a[k++] = v.x; a[k++] = v.y; a[k++] = v.a; a[k++] = v.rompu || v.souffle || 0; } } bande.push(a); };
    noter();
    const moment = (i, genre, passage) => { if (H.moments.length < 400) H.moments.push({ t: M.t, i, genre, passage: passage || null, x: H.coureurs[i].suivi.x }); };
    let ecoute = 0;
    function unPas() {
      M.pas(); H.t = M.t;
      for (const c of H.coureurs) {
        const A = c.acteur, s = c.suivi, f0 = s.franchis.length; if (!c.fini) { s.bouton(A); s.lire(A); }
        if (s.franchis.length > f0) moment(c.i, 'franchi', s.franchis[f0].id);
        if (A.mesures.chutes !== c.chutes) { c.chutes = A.mesures.chutes; moment(c.i, 'chute'); if (son && c.i === ecoute) son.souffle('depit', 0, 1); }
        if (A.mesures.releves !== c.releves) { c.releves = A.mesures.releves; moment(c.i, 'releve'); }
        if (A.etat.moment !== c.moment) { if (c.moment === 'ramasse' && son && c.i === ecoute) son.souffle('effort', 0, 1); c.moment = A.etat.moment; }
        const pont = A.objets.find((v) => v.rompu); if (pont && !c.pont) { c.pont = true; moment(c.i, 'pont', pont.id); }
        if (!c.fini && s.arrive != null) { c.fini = true; moment(c.i, 'arrivee'); A.changer(null); if (son) son.souffle('joie', 0, 1); }
        else if (!c.fini && (s.bloque > patience && !A.tenu || M.t > dureeMax || s.atteint != null)) { c.fini = true; c.atteint = s.atteint != null; c.abandon = !c.atteint && s.bloque > patience; if (c.abandon) moment(c.i, 'abandon'); A.changer(null); }
        if (A.assiste) H.assiste = true;
      }
      for (const c of M.contacts) if (c.acteur && c.impulsion > 0.02) { const q = H.coureurs[c.acteur.numero]; if (q && c.piece) q.figurine.choc(c.piece, c.impulsion, c.sol ? c.x : null, c.sol ? c.y : null, c.glisse); }
      if (son && M.contacts.length) son.contacts(ecoute < 0 ? M.contacts : M.contacts.filter((c) => !c.acteur || c.acteur.numero === ecoute), () => 0);
      if (M.n % CAD === 0) noter();
      H.fini = H.coureurs.every((c) => c.fini);
    }
    H.avancer = (dt, budget) => { H.direct = true; reste = Math.min(reste + dt, 0.25); const t0 = performance.now(); while (reste >= DT) { unPas(); reste -= DT; if (performance.now() - t0 > (budget || 24)) { reste = Math.min(reste, DT); break; } } };
    H.duree = () => (bande.length - 1) * CAD * DT;
    // reposer un instant enregistré
    H.rejouer = (t) => {
      H.direct = false; let k = 0;
      H.coureurs.forEach((c, i) => {
        const u = borne((Array.isArray(t) ? t[i] : t) / (CAD * DT), 0, bande.length - 1.001), a = Math.floor(u), f = u - a, A = bande[a], B = bande[Math.min(bande.length - 1, a + 1)], np = tailles[i][0];
        c.pr = [A.subarray(k, k + np), B.subarray(k, k + np), f]; const q = k + np; c.vues = c.vues || c.acteur.objets.map((v) => ({ id: v.id, objet: v.objet }));
        c.vues.forEach((v, j) => { const w = q + j * 4; v.x = A[w] + (B[w] - A[w]) * f; v.y = A[w + 1] + (B[w + 1] - A[w + 1]) * f; v.a = A[w + 2] + (B[w + 2] - A[w + 2]) * f; const e = A[w + 3]; if (v.objet.sorte === 'courant') v.souffle = e; else v.rompu = e; });
        k += np + tailles[i][1];
      });
    };
    const centre = (c) => { if (H.direct !== false) return c.acteur.etat.centre; const p = c.pr[0], j = c.acteur.iRacine * 3; return [p[j] + (c.pr[1][j] - p[j]) * c.pr[2], p[j + 1]]; };
    H.centre = centre;
    H.image = (dt) => {
      const vise = scene.vue.x, demi = scene.vue.large * 0.9 + 14, app = []; let sv = 0;
      for (const c of H.coureurs) {
        const objets = H.direct !== false ? c.acteur.objets : c.vues;
        if (H.direct !== false) c.figurine.poses(c.acteur.precedentes, c.acteur.poses, reste / DT); else c.figurine.poses(c.pr[0], c.pr[1], c.pr[2]);
        const h = c.acteur.humeur(); c.figurine.humeur(c.fini ? { effort: 0, peur: 0, fatigue: c.abandon ? 0.75 : 0.25, joie: c.suivi.arrive != null || c.atteint ? 1 : 0 } : h);
        c.copie.maj(objets, vise, demi); const v = objets.find((q) => q.objet.sorte === 'courant'); if (v) sv = v.souffle || 0;
        // les brins se couchent sous ses deux points les plus bas
        const e = c.figurine.etat, L = c.coureur.plan.pieces.map((p, i) => [e[i * 3], e[i * 3 + 1] - Math.min(p.l, p.h) / 2 - Math.abs(Math.sin(e[i * 3 + 2])) * Math.max(0, p.l - p.h) / 2, Math.min(1.9, Math.max(p.l, p.h) * 0.45 + 0.35)]).sort((a, b) => a[1] - b[1]); for (const q of L.slice(0, n > 2 ? 2 : 4)) app.push([q[0], c.z, q[2], q[1]]);
        const x = centre(c)[0]; if (dt > 0) { const w = (x - c.xs) / dt; c.vx += (borne(w, -25, 25) - c.vx) * Math.min(1, dt * 1.3); } c.xs = x; c.bas += (Math.max(0, L[0][1]) - c.bas) * Math.min(1, dt * 2);
      }
      D.appuis(app); D.souffle(sv);
    };
    H.classement = () => P.classer(H.coureurs.map((c) => c.suivi.resume()));
    H.tete = () => H.classement()[0];
    let xc = null, hate = 0;
    H.camera = (q) => {
      const [l, h] = [scene.mesures().l, scene.mesures().h], por = l / h < 0.9, dt = q.dt || 0, c = H.coureurs[borne(q.qui || 0, 0, n - 1)]; ecoute = c.i; let v;
      for (const f of H.coureurs) f.figurine.vedette = f === c;
      if (q.mode === 'entiere') { const ar = Math.min(T.arrivee, 400), a = -8, b = ar + 8; v = { x: (a + b) / 2, y: por ? 6 : 26, z: -(n - 1) * ecart / 2, large: por ? 150 : b - a, haut: por ? 26 : 24, cote: 0 }; if (por) v.x = borne(centre(c)[0] + 20, 60, b - 70); }
      else if (q.mode === 'tous') { let a = 1e9, b = -1e9; for (const f of H.coureurs) { const x = centre(f)[0]; a = Math.min(a, x); b = Math.max(b, x); } const la = borne(b - a + 34, por ? 30 : 52, por ? 80 : 150), pr = (n - 1) * ecart; v = { x: b - a + 34 > la ? centre(c)[0] : (a + b) / 2 + 3, y: 1.5, z: -pr / 2, large: Math.max(la, pr * (por ? 0.95 : 1.55)), haut: por ? 34 : 27, cote: por ? -8 : -20 }; }
      else if (q.mode === 'cote') { v = { x: q.x, y: 1.5, z: -(n - 1) * ecart / 2, large: Math.max((q.l || 30) + (por ? 10 : 26), (n - 1) * ecart * (por ? 0.95 : 1.5)), haut: por ? 36 : 30, cote: por ? -6 : -18 }; }
      else { // suivre : la caméra devance l'appui, ne coupe jamais les pieds
        const x = centre(c)[0] + borne(c.vx * 0.55, -2, por ? 1.2 : 5) + (por ? 0.4 : 2.6); if (xc == null || q.coupe) xc = x; const loin = Math.max(0, Math.abs(scene.vue.x - centre(c)[0]) - (por ? 1.4 : 3)), marge = por ? 2.2 : 4; hate = loin * 4; xc += (x - xc) * Math.min(1, dt * (por ? 3.4 : 1.9)); xc = borne(xc, centre(c)[0] - (por ? 1.5 : 3), centre(c)[0] + marge); // jamais hors du cadre, même quand le vent l'emporte
        const fin = T.arrivee < 1e5 ? borne((xc - T.arrivee + 60) / 50, 0, 1) : 0, la = q.large || (n > 1 ? (por ? 19 : 33) : (por ? 16.5 : 27)); v = { x: xc, y: (por ? 3.4 : 3.6) + c.bas * 0.6 + (n > 1 && !por ? -0.4 : 0), z: c.z, large: la, haut: n > 1 ? 13 : por ? 8 : 6.5, cote: -13 - 9 * fin };
      }
      // de près, on n'a rien entre soi et celui qu'on suit : les pistes de devant s'effacent
      const cache = (q.mode || 'suivre') === 'suivre' ? c.i : 0; for (const f of H.coureurs) { f.figurine.visible = f.i >= cache; f.copie.groupe.visible = f.i >= cache; }
      scene.camera(Object.assign({ mode: 'libre', vite: (q.vite || 3) + ((q.mode || 'suivre') === 'suivre' ? hate : 0), coupe: q.coupe ? 1 : 0 }, v));
    };
    // la main (jeu libre seulement) : toute aide marque la course
    H.toucherObjet = (i, x, y, force) => { const c = H.coureurs[i], b = c.acteur.piste.objets.filter((q) => q.corps && q.corps.isDynamic()).map((q) => ({ q, d: Math.hypot(q.vue.x - x, (q.vue.y - y) * 1.5) - q.vue.objet.l / (q.vue.id.includes(':') ? 8 : 2) })).sort((a, d) => a.d - d.d)[0]; if (!b || b.d > 1.5) return null; const V = ML.planck.Vec2, k = b.q.corps; k.applyLinearImpulse(V(0, -k.getMass() * (force || 9)), V(x / 5, k.getPosition().y), true); c.acteur.assiste = true; return b.q.vue.objet; };
    H.detruire = () => { for (const c of H.coureurs) { scene.retirer(c.figurine); c.copie.detruire(); } H.coureurs.length = 0; D.appuis([]); D.souffle(0); };
    return H;
  };

  // ————————————————————————————————————————————————————————————————————————————————————— la vue
  const CSS = `
.ml-fil { position:absolute; left:16px; right:176px; top:18px; height:44px; pointer-events:none !important; transition:opacity .8s; }
.ml-fil i { position:absolute; left:0; right:0; top:15px; height:2px; background:linear-gradient(90deg,#e8c99055,#e8c990aa); border-radius:2px; }
.ml .ml-fil button { position:absolute; top:-7px; width:44px; height:44px; margin-left:-22px; padding:0; border:0; background:transparent; pointer-events:auto; }
.ml .ml-fil button::after { content:""; position:absolute; left:18px; top:18px; width:8px; height:8px; border-radius:50%; background:#2a160b; border:1.5px solid #e8c990; box-sizing:border-box; transition:transform .3s, background .3s; }
.ml .ml-fil button.passe::after { background:#e8c990; } .ml .ml-fil button.ici::after { transform:scale(1.7); background:#c9702f; }
.ml-fil b { position:absolute; top:8px; width:16px; height:16px; margin-left:-8px; border-radius:50%; border:2px solid #fff3df; box-sizing:border-box; box-shadow:0 1px 5px #000a; transition:left .25s linear; }
.ml-fil b.but { width:13px; height:13px; top:9.5px; border:0; background:radial-gradient(circle at 35% 30%,#fff,#e6dced 55%,#a9b6b8); }
.ml-fil span { position:absolute; top:28px; transform:translateX(-50%); white-space:nowrap; font-style:italic; font-size:14px; text-shadow:0 1px 6px #000,0 0 2px #000; }
.ml-titre:not(.parti) ~ .ml-hotes .ml-fil { opacity:0; }
.ml-podium { position:absolute; left:14px; top:84px; width:min(310px,calc(100vw - 28px)); display:flex; flex-direction:column; gap:5px; }
.ml-podium[hidden] { display:none; }
.ml .ml-podium button { display:flex; align-items:center; gap:9px; min-height:46px; padding:4px 12px 4px 8px; text-align:left; border-radius:14px; border:1px solid #d9b98a3a; background:#1d0f07b8; }
.ml .ml-podium button.ici { border-color:#ffd98f; background:#4a2712dd; }
.ml-podium em { font-style:normal; width:18px; height:18px; flex:none; border-radius:50%; border:2px solid #fff3df; }
.ml-podium small { display:block; opacity:.8; font-size:12.5px; }
.ml-fiche { position:absolute; left:50%; top:70px; transform:translateX(-50%); width:min(430px,calc(100vw - 28px)); box-sizing:border-box; padding:12px 16px; text-align:center; border-radius:18px; background:#24130af0; border:1px solid #d9b98a55; box-shadow:0 10px 34px #000a; }
.ml-fiche[hidden] { display:none; } .ml-fiche p { margin:2px 0 10px; font-style:italic; } .ml-fiche h3 { margin:0; font-weight:normal; font-size:19px; }
.ml .ml-fiche button { min-height:46px; margin:2px 3px; padding:4px 16px; border-radius:23px; border:1px solid #d9b98a66; background:#5a2f16; } .ml .ml-fiche button.doux { background:transparent; }
.ml-surface { position:absolute; inset:0; touch-action:none; } .ml-surface[hidden] { display:none; }
.ml .ml-grille button.choisi { border-color:#ffd98f; background:#7a4220; } .ml-grille small { opacity:.75; font-size:11.5px; }
.ml-hote-salon .ml-tiroir { padding-bottom:0; } .ml .ml-hote-salon .ml-fermer { position:sticky; bottom:10px; margin:12px 0 10px; background:#6b3a1c; box-shadow:0 -6px 22px 12px #24130ae0; }
.ml-efface .ml-podium { opacity:.55; transition:opacity .7s; }
@media (max-width:560px) { .ml-fil { left:20px; right:24px; top:72px; } .ml-podium { top:172px; } .ml .ml-podium button { min-height:44px; font-size:13px; } .ml-fiche { top:128px; } .ml-fil span { top:-17px; } }`;
  const teinteCss = (c) => { const T = ML.figurines && ML.figurines.TEINTES, k = T && (c.teinte || ML.figurines.ORDRE[(c.index || 0) % ML.figurines.ORDRE.length]), v = T && T[k]; return v ? 'rgb(' + v.map((x) => Math.round(255 * Math.pow(Math.min(1, x * 1.35), 1 / 2.2))).join(',') + ')' : '#c9702f'; };

  ML.vues = ML.vues || {};
  ML.vues.salon = { id: 'salon', nom: 'Le salon', creer(ctx) {
    const scene = ctx.scene, hote = ctx.hote, son = ctx.son, mem = ctx.memoire;
    if (!document.querySelector('style[data-ml-salon]')) { const s = el('style'); s.dataset.mlSalon = '1'; s.textContent = CSS; document.head.append(s); }
    const surface = el('div', 'ml-surface'), fil = el('div', 'ml-fil'), podium = el('div', 'ml-podium'), fiche = el('div', 'ml-fiche'), tiroir = el('div', 'ml-tiroir'); surface.hidden = podium.hidden = fiche.hidden = tiroir.hidden = true; let court = null; hote.append(surface, fil, podium, fiche, tiroir);
    let actif = false, mode = 'promenade', H = null, parcours = null, vite = 1, voir = 'suivre', qui = 0, choisiParDoigt = false, temps = 0, attente = 0, pretDecor = false, coupe = true, fete = null, prise = null, ecole = null, cote = null, solo = null, bac = null, xRange = 40, choisis = [];
    const reg = () => (mem.reglages.salon = mem.reglages.salon || { champions: [], parcours: null });
    const candidatsDe = () => { // tous ceux qu'on peut inviter, des premiers ratés aux championnes du salon
      const l = [], met = (c) => { if (c.commande && c.plan) l.push(Object.assign({ cle: l.length }, c)); };
      for (const c of reg().champions) met(Object.assign({ genre: 'entraînée ici' }, c));
      for (const c of salon.champions()) met({ plan: c.plan, commande: c.commande, nom: c.nom, genre: c.temps ? 'connaît le chemin' : 'élève du salon', pens: c.id, salon: 1 });
      for (const f of mem.familles.slice(-6)) { let L; try { L = ML.lignee.depuis(f); } catch (e) { continue; } if (L.record) met({ plan: L.record.plan, commande: L.record.commande, nom: f.nom, genre: 'championne, génération ' + L.record.gen }); const a = L.fondateurs.filter(Boolean).sort((p, q) => p.note - q.note)[0]; if (a) met({ plan: a.plan, commande: a.commande, nom: f.nom, genre: 'ancêtre, premier essai', ancetre: 1 }); }
      for (const p of ML.pensionnaires) { const e = p.etapes; if (!e) continue; const k = (ML.ancetreSalon && ML.ancetreSalon[p.id]) || 0; met({ plan: p.plan, commande: e.premiere[k], nom: p.nom, genre: 'ancêtre, premier essai', pens: p.id, ancetre: 1 }); met({ plan: p.plan, commande: e.championne, nom: p.nom, genre: 'championne de la table', pens: p.id }); }
      for (const q of mem.creatures.slice(-6)) { const plan = q.plan || q; if (plan && plan.pieces) met({ plan, commande: ML.commande.neuve(plan, ML.graineDe(plan.id || plan.nom || 'x')), nom: plan.nom || 'Ta créature', genre: 'tout premier essai', ancetre: 1 }); }
      return l;
    };
    const parDefaut = () => { const C = candidatsDe(), pr = ML.prixSalon || []; const l = pr.map((q) => C.find((c) => c.pens === q[0] && (q[1] === 'ancetre' ? c.ancetre : q[1] === 'salon' ? c.salon && (q[2] == null || c.nom === q[2]) : !c.ancetre && !c.salon))).filter(Boolean); return (l.length >= 2 ? l : C.slice(0, 4)).slice(0, 4); };

    // ————— le fil : tout le parcours sur une ligne
    let points = [], boutons = [], legende = null, dernierIci = '';
    const xFil = (x) => { const a = H ? H.terrain : null; if (!a) return 0; const b = a.but != null ? a.but + 14 : a.arrivee < 1e5 ? a.arrivee : 60; return borne(x / b, 0, 1) * 100; };
    function dessinerFil() {
      fil.replaceChildren(el('i')); points = []; boutons = []; fil.hidden = mode === 'ranger'; if (!H) return;
      for (const p of H.terrain.passages) { const b = el('button'); b.type = 'button'; b.style.left = xFil((p.x0 + p.x1) / 2) + '%'; b.setAttribute('aria-label', p.nom); b.onclick = () => { son.ui(); toucherPassage(p); }; fil.append(b); boutons.push([p, b]); }
      if (H.terrain.arrivee < 1e5 && H.terrain.but == null) { const b = el('b', 'but'); b.style.left = '100%'; fil.append(b); }
      for (const c of H.coureurs.slice().reverse()) { const b = el('b'); b.style.background = teinteCss(Object.assign({ index: c.i }, c.coureur)); fil.append(b); points[c.i] = b; }
      legende = el('span'); fil.append(legende); dernierIci = '';
    }
    function majFil() {
      if (!H) return; for (const c of H.coureurs) points[c.i].style.left = xFil(H.centre(c)[0]) + '%'; const c = H.coureurs[qui]; if (!c) return; const x = H.centre(c)[0]; let ici = null;
      for (const [p, b] of boutons) { const la = x > p.x0 - 6 && x < p.x1 + 2; if (la) ici = p; b.classList.toggle('ici', la); b.classList.toggle('passe', c.suivi.franchis.some((f) => f.id === p.id)); }
      const t = ici ? ici.nom : ''; if (t !== dernierIci) { dernierIci = t; legende.textContent = t; if (ici) legende.style.left = borne(xFil((ici.x0 + ici.x1) / 2), 12, 88) + '%'; }
    }
    function toucherPassage(p) {
      if (mode === 'prix' && H && H.fini) return comparer(p);
      if (mode === 'ecole') return;
      const c = H && H.coureurs[qui]; if (!c) return; const m = P.meubles[p.sorte]; fiche.replaceChildren(el('h3', '', p.nom), el('p', '', m.phrase)); const a = el('button', '', 'S’entraîner sur ce passage'), d = el('button', '', 'La famille, ici'), b = el('button', 'doux', 'Fermer'); a.type = b.type = d.type = 'button'; d.onclick = () => { fiche.hidden = true; duel(p, c.coureur); }; a.onclick = () => { fiche.hidden = true; entrainer(p, c.coureur); }; b.onclick = () => { fiche.hidden = true; }; fiche.append(a, d, b); fiche.hidden = false; podium.hidden = true; ctx.message('');
    }

    // ————— lancer une course
    function poser(coureurs, o) { if (H) H.detruire(); H = salon.theatre(scene, Object.assign({ parcours, coureurs, son }, o || {})); qui = 0; choisiParDoigt = false; coupe = true; fete = null; cote = null; attente = 0; podium.hidden = true; dessinerFil(); ctx.actualiser(); return H; }
    function promener(c) { fermer(); mode = 'promenade'; solo = c || solo || premier(); choisis = [solo]; voir = 'suivre'; vite = 1; poser([solo]); if (!H.terrain.passages.length) ctx.message('Le chemin est vide. Il peut marcher tranquille.'); }
    const premier = () => { const C = candidatsDe(); return C.find((c) => c.salon && c.pens === 'galet') || C.find((c) => c.salon) || C[0]; };
    function prix(l) { fermer(); court = null; mode = 'prix'; choisis = (l && l.length ? l : choisis.length > 1 ? choisis : parDefaut()).slice(0, 4); voir = 'tous'; vue.auto = 7; vite = 1; poser(choisis.map((c, i) => Object.assign({}, c, { index: i, nom: c.ancetre && !/ancêtre/.test(c.nom) ? c.nom + ', l’ancêtre' : c.nom }))); ctx.message(choisis.length + ' coureurs, chacun sa copie du salon. Personne ne les aide.', 5); }
    // une course courte : le même bout de salon, quatre fois
    function duel(p, c) {
      const C = candidatsDe(), meme = (q) => q.pens && q.pens === c.pens, l = [c].concat(C.filter((q) => meme(q) && q.commande !== c.commande && (q.ancetre || q.salon || q.pens))), vus = [], u = l.filter((q) => { const k = JSON.stringify(q.commande); if (vus.includes(k)) return false; vus.push(k); return true; });
      if (c.pens && !u.some((q) => q.genre === 'une idée')) { const e = ML.pensionnaire(c.pens); if (e && e.etapes && u.length < 4) u.push({ plan: e.plan, commande: e.etapes.idee, nom: e.nom, genre: 'une idée', pens: c.pens }); }
      const a = u.find((q) => q.ancetre), q4 = (a ? u.filter((q) => q !== a).slice(0, 3).concat(a) : u.slice(0, 4)); fermer(); mode = 'prix'; choisis = q4; court = p; voir = 'tous'; vue.auto = 0; vite = 1;
      poser(q4.map((q, i) => { const t = q.ancetre ? 'L’ancêtre' : q.genre.replace(/^(connaît|entraînée)/, (z) => 'Celui qui ' + (z === 'connaît' ? z : 's’est entraîné')); return Object.assign({}, q, { index: i, nom: t[0].toUpperCase() + t.slice(1), genre: q.nom }); }), { terrain: P.approche(parcours, p.id, { avant: 10, but: 3 }), patience: 9, duree: 45 }); ctx.message(p.nom + ', et rien d’autre. ' + q4.length + ' de la même famille.', 5);
    }
    function finir() { // le classement
      podium.replaceChildren(); podium.hidden = false; const cl = H.classement();
      cl.forEach((i, k) => { const c = H.coureurs[i], r = c.suivi.resume(), b = el('button'), t = el('div'), f = r.franchis[r.franchis.length - 1]; b.type = 'button'; const p = el('em'); p.style.background = teinteCss(Object.assign({ index: i }, c.coureur)); const m = P.meubles; void m;
        t.append(document.createTextNode((k + 1) + '. ' + c.nom), el('small', '', (c.coureur.genre ? c.coureur.genre + ' · ' : '') + (r.arrive != null ? 'au bouton en ' + sec(r.arrive) : r.atteint != null ? 'franchi en ' + r.atteint.toFixed(1).replace('.', ',') + ' s' : f ? 'après « ' + f.nom.toLowerCase() + ' », ' + cm(r.au) + ' de plus' : cm(r.loin) + (court ? ' depuis la craie' : ' depuis le fauteuil')))); b.append(p, t); b.onclick = () => { son.ui(); qui = i; choisiParDoigt = true; revoir(); }; podium.append(b); });
      const a = H.coureurs[cl[0]]; const exploit = exploits(); ctx.message(exploit || (a.suivi.arrive != null ? a.nom + ' a touché le bouton.' : court ? (a.atteint ? a.nom + ' passe en premier.' : 'Personne n’a franchi le passage.') : 'Personne n’est arrivé. ' + a.nom + ' est passé le plus loin.'), 7); ctx.actualiser();
    }
    // l'ancêtre a-t-elle fait mieux que ses descendantes quelque part ? On le lit dans les temps, sans l'arranger
    function exploits() { const A = H.coureurs.find((c) => c.coureur.ancetre); if (!A || H.coureurs.length < 2) return null; if (court) { const autres = H.coureurs.filter((c) => c !== A); if (!A.atteint) return null; if (autres.every((c) => !c.atteint)) return 'L’ancêtre est la seule à passer. Elle n’a jamais su marcher.'; return autres.every((c) => !c.atteint || c.suivi.atteint > A.suivi.atteint) ? 'L’ancêtre passe avant toute sa descendance.' : null; } for (const p of H.terrain.passages) { const du = (c) => { const f = c.suivi.franchis.find((q) => q.id === p.id); return f && c.suivi.entrees[p.id] != null ? f.t - c.suivi.entrees[p.id] : null; }; const a = du(A); if (a == null) continue; const autres = H.coureurs.filter((c) => c !== A && c.suivi.entrees[p.id] != null); if (autres.length && autres.every((c) => du(c) == null)) return 'L’ancêtre est la seule à avoir franchi « ' + p.nom.toLowerCase() + ' ».'; if (autres.length > 1 && autres.every((c) => du(c) == null || du(c) > a)) return 'Sur « ' + p.nom.toLowerCase() + ' », c’est l’ancêtre la plus rapide.'; } return null; }
    let tRejeu = 0;
    function revoir() { cote = null; tRejeu = 0; voir = 'suivre'; mode = 'prix'; H.rejeu = true; coupe = true; for (const b of podium.children) b.classList.remove('ici'); const k = H.classement().indexOf(qui); if (podium.children[k]) podium.children[k].classList.add('ici'); const e = H.coureurs[qui].suivi; tRejeu = 0; void e; ctx.actualiser(); }
    function comparer(p) { // côte à côte : l'horloge de chacun part quand il entre dans ce passage
      const e = H.coureurs.map((c) => c.suivi.entrees[p.id]); if (e.every((t) => t == null)) { ctx.message('Personne n’est allé jusque-là.'); return; } const fin = H.coureurs.map((c, i) => { const f = c.suivi.franchis.find((q) => q.id === p.id); return e[i] == null ? 0 : f ? f.t - e[i] : 9; });
      cote = { p, e, t: -1, duree: Math.min(26, Math.max(...fin) + 1.5) }; H.rejeu = true; voir = 'cote'; coupe = true; podium.hidden = true; const l = H.coureurs.map((c, i) => [c, e[i] == null ? null : c.suivi.franchis.some((f) => f.id === p.id) ? fin[i] : -1]); ctx.message(p.nom + ' : ' + l.map(([c, t]) => c.nom.replace(/^(Le|La) /, '') + ' ' + (t == null ? 'pas venu' : t < 0 ? 'resté là' : sec(t))).join(' · '), 9); ctx.actualiser();
    }

    // ————— s'entraîner sur un passage : la vraie lignée, sur un bout du vrai salon
    function entrainer(p, c) {
      fermer(); mode = 'ecole'; const terrain = P.approche(parcours, p.id, p.x0 <= 30 ? { avant: p.x0 } : {}), L = ML.lignee(c.plan, { graine: ML.graineDe(p.id + (c.nom || '') + (reg().champions.length + 1)), terrain, duree: 25, base: [c.commande], nom: c.nom, varier: false });
      ecole = { p, c, L, terrain, calcul: false, file: 0, vus: 0, depart: null }; ctx.message('Huit petits de ' + (c.nom || 'la créature') + ' essaient. Le premier a gardé exactement sa façon de faire.', 6); suivante();
    }
    function suivante() {
      const e = ecole; if (!e || e.calcul) return; e.calcul = true; ctx.actualiser();
      const jouer = () => { if (ecole !== e) return; const l = e.L.individus.map((i, k) => ({ plan: i.plan, commande: i.commande, nom: 'n° ' + (k + 1), index: k })); if (e.depart == null) e.depart = l.length ? e.L.individus[0].note : 0; poser(l, { terrain: e.terrain, ecart: 9, patience: 5, duree: 25 }); voir = 'tous'; e.t = 0; const b = e.L.record, s = b.mesures.salon; ctx.message('Génération ' + e.L.gen + ' · la meilleure ' + (s.atteint != null ? 'franchit le passage en ' + sec(s.atteint) : 'avance de ' + cm(s.loin) + ' sur ' + cm(e.terrain.but)), 6); };
      const une = () => e.L.generation().then(() => { if (ecole !== e) return; e.calcul = false; if (e.file > 0) { e.file--; ctx.message('Génération ' + e.L.gen + '… ' + e.file + ' encore', 3); e.calcul = true; une(); } else jouer(); ctx.actualiser(); }, (x) => { if (ecole === e) { e.calcul = false; if (x.message !== 'annule') ctx.message('Le calcul s’est arrêté : ' + x.message); } }); une();
    }
    function repartir() { // depuis le fauteuil : la nouvelle à côté de l'ancienne
      const e = ecole, r = e.L.record, n = Object.assign({}, e.c, { commande: r.commande, plan: r.plan, nom: e.c.nom, genre: 'entraînée sur « ' + e.p.nom.toLowerCase() + ' », génération ' + r.gen, ancetre: 0, salon: 0 }), s = reg(); delete n.cle; s.champions.unshift(ML.copie(n)); s.champions.length = Math.min(s.champions.length, 10); mem.sauver();
      prix([n, Object.assign({}, e.c, { genre: 'avant l’entraînement' })]); ctx.message('Retour au fauteuil. La nouvelle court devant, l’ancienne derrière : une bonne idée ici peut gâcher la suite.', 7);
    }

    // ————— réarranger le salon, avec la brique commune `bac`
    const V = () => new scene.THREE.Vector3();
    function projeter(x, y, z) { const a = V().set(x, y, z).project(scene.cam), b = V().set(x + 1, y, z).project(scene.cam), [l, h] = ctx.taille(); return { x: (a.x + 1) / 2 * l, y: (1 - a.y) / 2 * h, k: Math.abs(b.x - a.x) / 2 * l }; }
    function versX(px) { const [l, h] = ctx.taille(), d = V().set(px / l * 2 - 1, 1 - (h * 0.5) / h * 2, 0.5).unproject(scene.cam).sub(scene.cam.position), k = -scene.cam.position.z / d.z; return scene.cam.position.x + d.x * k; }
    const fini = () => (parcours.arrivee == null ? 350 : parcours.arrivee);
    const versMeuble = (o) => { const m = { id: 'm' + o.id, sorte: o.donnees.sorte, x: Math.round((o.x - o.r) * 10) / 10 }; if (Math.cos(o.lacet) < 0) m.miroir = 1; if (o.donnees.h) m.h = o.donnees.h; return m; };
    const deMeuble = (m) => { const c = P.meubles[m.sorte], l = m.l || c.l; return { donnees: { sorte: m.sorte, h: m.h || 0 }, x: m.x + l / 2, lacet: m.miroir ? Math.PI : 0 }; };
    function ranger() {
      fermer(); if (H) { H.detruire(); H = null; } mode = 'ranger'; surface.hidden = false; fil.hidden = true; xRange = 40;
      if (!bac) {
        // un doigt dans le vide fait glisser le salon : ce geste-là est pris avant le bac
        let glisse = null; const sous = (x, y) => bac.objets.some((o) => { const a = projeter(o.x, 0, 0), b = projeter(o.x, o.h, 0); return Math.abs(x - a.x) < Math.max(26, o.r * a.k) && y < a.y + 34 && y > b.y - 50; });
        surface.addEventListener('pointerdown', (e) => { const r = surface.getBoundingClientRect(); if (glisse || !sous(e.clientX - r.left, e.clientY - r.top)) { e.stopImmediatePropagation(); if (!glisse) { glisse = { id: e.pointerId, x: e.clientX, x0: xRange, n: 0 }; surface.setPointerCapture(e.pointerId); } } }, true);
        surface.addEventListener('pointermove', (e) => { if (!glisse || e.pointerId !== glisse.id) return; e.stopImmediatePropagation(); glisse.n = Math.max(glisse.n, Math.abs(e.clientX - glisse.x)); xRange = borne(glisse.x0 - (e.clientX - glisse.x) / Math.max(2, projeter(xRange, 0, 0).k), 0, fini() + 6); }, true);
        for (const t of ['pointerup', 'pointercancel']) surface.addEventListener(t, (e) => { if (!glisse || e.pointerId !== glisse.id) return; e.stopImmediatePropagation(); if (glisse.n < 8) bac.rien(); glisse = null; ctx.actualiser(); }, true);
        bac = g.BAC_A_SABLE.creer({ hote: surface, cle: 'maladroits-salon', limites: { x: [6, 344], z: [0, 0] }, projeter, versSol: (x) => ({ x: versX(x), z: 0 }),
          gabarit: (d) => { const c = P.meubles[d.sorte]; return { r: c.l / 2, h: Math.max(1.4, d.h || c.h), empilable: false }; },
          surSelection: () => ctx.actualiser(), surChange: (r) => changer(r) });
      }
      bac.activer(true); charger(parcours); const m = ctx.taille(); void m; ctx.message('Fais glisser un objet pour le déplacer. Dans le vide, tu te promènes.', 6); ctx.actualiser();
    }
    let vueRange = null, muet = false;
    function charger(pa) { muet = true; bac.objets = []; pa.meubles.forEach((m) => { const d = deMeuble(m); bac.poser(d.donnees, d.x, 0, { lacet: d.lacet, sansMemo: true }); }); bac.rien(); muet = false; changer('charger'); }
    function changer(r) {
      if (muet || mode !== 'ranger' || !bac) return;
      if (r === 'deplacer') { for (const o of bac.objets) { const q = vueRange && vueRange.liste.find((z) => z.ob.id === 'm' + o.id); if (q) q.groupe.parent === vueRange.groupe && (q.decal = o.x - o.r - q.ob.x); } return; }
      if (r === 'incliner') { for (const o of bac.objets) { if (o.incl) { if (o.donnees.sorte === 'cale') o.donnees.h = borne(Math.tan(Math.min(0.6, o.incl)) * P.meubles.cale.l, 0.6, 5); o.incl = 0; } } }
      // deux objets ne tiennent pas au même endroit : celui qu'on pose cherche la place libre la plus proche
      const zone = (o) => o.donnees.sorte === 'courant' || o.donnees.sorte === 'tapis', sel = new Set(bac.selection());
      for (const o of bac.objets) { if (!sel.has(o.id) || zone(o)) continue; const autres = bac.objets.filter((q) => q !== o && !zone(q)), libre = (x) => x - o.r > 5 && x + o.r < fini() - 4 && autres.every((q) => Math.abs(q.x - x) >= q.r + o.r - 0.01); if (!libre(o.x)) { let b = null; for (let d = 0.5; d < 340 && b == null; d += 0.5) { if (libre(o.x + d)) b = o.x + d; else if (libre(o.x - d)) b = o.x - d; } if (b != null) o.x = b; } }
      parcours = { v: 1, nom: parcours.nom || 'Mon salon', depart: 0, arrivee: 350, meubles: bac.objets.map(versMeuble).sort((a, b) => a.x - b.x) }; reg().parcours = parcours; mem.sauver();
      const T = P.terrain(parcours), D = scene.decorActif; if (vueRange) vueRange.detruire(); D.terrain(T, { pistes: 1 }); vueRange = D.copie(T, 0, 0, { large: 11.5 }); const M = ML.monde(T, 1), A = M.poser(ML.pensionnaires[0].plan, null, -60); for (let i = 0; i < 40; i++) M.pas(); vueRange.objets = A.objets; ctx.actualiser();
    }
    function ajouter() { ouvrir('Que pose-t-on ?', Object.entries(P.meubles).filter(([k]) => k !== 'bouton').map(([k, c]) => ({ nom: c.nom, petit: c.phrase, faire() { fermerTiroir(); const o = bac.poser({ sorte: k, h: 0 }, borne(xRange, 12, 330), 0); bac.selection([o.id]); changer('pose'); xRange = o.x; } }))); }
    const pile = (f) => () => { f(); };

    // ————— le tiroir des invités
    function ouvrir(titre, l, o) {
      tiroir.replaceChildren(el('h2', '', titre)); const gr = el('div', 'ml-grille'); tiroir.append(gr);
      for (const c of l) { const b = el('button'); b.type = 'button'; if (c.plan) { const v = ML.vignette(c.plan, 76, { large: 112, index: c.index || 0 }); b.append(v); } b.append(el('span', '', c.nom), el('small', '', c.petit || '')); b.onclick = () => { son.ui(); c.faire(b); }; if (c.choisi) b.classList.add('choisi'); gr.append(b); }
      const f = el('button', 'ml-fermer', (o && o.fin) || 'Fermer'); f.type = 'button'; f.onclick = () => { son.ui(); fermerTiroir(); if (o && o.faire) o.faire(); }; tiroir.append(f); tiroir.hidden = false;
    }
    const fermerTiroir = () => { tiroir.hidden = true; tiroir.replaceChildren(); };
    function inviter() { const C = candidatsDe(), s = []; ouvrir('Qui part du fauteuil ? Un seul, ou jusqu’à quatre.', C.map((c) => ({ plan: c.plan, nom: c.nom, petit: c.genre, faire(b) { const i = s.indexOf(c); if (i >= 0) { s.splice(i, 1); b.classList.remove('choisi'); } else if (s.length < 4) { s.push(c); b.classList.add('choisi'); } else ctx.message('Quatre, c’est déjà une foule.'); } })), { fin: 'En piste', faire() { if (s.length === 1) promener(s[0]); else if (s.length > 1) prix(s); } }); }

    function fermer() { fiche.hidden = true; podium.hidden = true; fermerTiroir(); if (ecole) { ecole.L.annuler(); ecole = null; } if (mode === 'ranger') { if (bac) bac.activer(false); surface.hidden = true; if (vueRange) { vueRange.detruire(); vueRange = null; } scene.camera({ bas: 0 }); } cote = null; }
    const attendre = () => { // le décor peut arriver après la vue
      if (scene.decorId !== 'salon') { pretDecor = false; const p = scene.decor('salon'); const suite = () => { pretDecor = true; }; Promise.race([p, new Promise((r) => setTimeout(r, 9000))]).then(suite, suite); } else pretDecor = true; };
    /* la manette (../manette) : les meubles qu'on range glissent le long du salon ; une pièce saute par-dessus sa voisine */
    let gesteM = 0, finM = 0;
    const seuls = () => (mode === 'ranger' && bac && bac.selection().length ? bac.objets.filter((o) => bac.selection().includes(o.id)) : []);
    const zoneM = (o) => o.donnees.sorte === 'courant' || o.donnees.sorte === 'tapis';
    function poserM() { if (!finM) return; clearTimeout(finM); finM = 0; changer('pose'); }
    const manette = {
      actif: () => actif && mode === 'ranger' && !!bac && tiroir.hidden,
      choisie() { const o = seuls()[0]; return o ? { id: o.id, x: o.x, y: 0, z: 0, sol: 0, l: o.r * 2, p: o.h } : null; },
      voisins: () => (bac ? bac.objets.filter((o) => !bac.selection().includes(o.id)).map((o) => ({ x: o.x, y: 0, z: 0, l: o.r * 2, p: o.h })) : []),
      projeter: (x, y) => { const p = projeter(x, y, 0); return [p.x, p.y]; },
      bouger(v) {
        const o = seuls()[0]; if (!o || !v.dx) return false;
        let x = o.x + v.dx;
        if (!zoneM(o)) for (let i = 0; i < bac.objets.length; i++) { const q = bac.objets.find((z) => z !== o && !zoneM(z) && Math.abs(z.x - x) < z.r + o.r - 0.01); if (!q) break; x = q.x + Math.sign(v.dx) * (q.r + o.r + 0.05); }
        x = borne(x, o.r + 5.1, fini() - o.r - 4.1); if (Math.abs(x - o.x) < 0.001) return false;
        if (Date.now() - gesteM > 600) bac.memoriser();
        gesteM = Date.now(); o.x = x; changer('deplacer'); clearTimeout(finM); finM = setTimeout(poserM, 800);
        const [L] = ctx.taille(), px = projeter(x, 0, 0).x; if (px < L * 0.2 || px > L * 0.8) xRange = borne(x, 0, fini() + 6);
        return true;
      },
      valider() { poserM(); bac.rien(); ctx.actualiser(); },
      annuler() { poserM(); const s = bac.selection(); bac.annuler(); bac.selection(s.filter((id) => bac.objets.some((o) => o.id === id))); changer('annuler'); },
      copier() { poserM(); bac.dupliquer(); changer('double'); },
      jeter() { poserM(); bac.supprimer(); },
      voisine(sens) { poserM(); const l = bac.objets.slice().sort((a, b) => a.x - b.x); if (!l.length) return; const i = l.findIndex((o) => o.id === bac.selection()[0]), o = l[(i + sens + l.length) % l.length]; bac.selection([o.id]); xRange = o.x; },
      cadrer() { const o = seuls()[0]; if (o) xRange = borne(o.x, 0, fini() + 6); },
    };
    const vue = {
      manette,
      entrer(d) { actif = true; d = d || {}; attendre(); parcours = d.parcours || reg().parcours || P.decouverte(); if (d.coureurs || d.prix) prix(d.coureurs); else promener(d.plan && d.commande ? { plan: d.plan, commande: d.commande, nom: d.nom || d.plan.nom } : null); if (mode === 'promenade') ctx.message('Sous le fauteuil, tout commence. Le bouton de nacre est à trois mètres cinquante.', 6); },
      sortir() { fermer(); if (H) H.detruire(); H = null; actif = false; fil.replaceChildren(); mode = 'promenade'; },
      taille() { coupe = true; },
      image(t, dt) {
        if (!actif) return; temps = t; const D = scene.decorActif; if (D.densite && vue.q !== ctx.qualite()) { vue.q = ctx.qualite(); D.densite([0.3, 0.5, 0.8, 1][vue.q] || 0.8); }
        if (mode === 'ranger') { if (vueRange) { vueRange.maj(vueRange.objets, null); for (const r of vueRange.liste) if (r.decal) { r.groupe.position.x += r.decal; if (r.fixe == null) r.fixe = 1; r.decal0 = r.decal; } } const por = ctx.taille()[0] / ctx.taille()[1] < 0.9; scene.camera({ mode: 'libre', x: xRange, y: por ? 3 : 6, z: 0, large: por ? 52 : 80, haut: 14, cote: 0, vite: 7, bas: 60, coupe: coupe ? 1 : 0 }); coupe = false; D.appuis([]); D.souffle(0.35 + 0.35 * Math.sin(t)); if (bac) bac.dessiner(); return; }
        if (!H) return;
        const lent = fete && fete.t < 2.6 ? 0.35 : 1; if (fete) fete.t += dt;
        if (cote) { cote.t += dt; if (cote.t > cote.duree + 1) cote.t = -1; H.rejouer(cote.e.map((e) => (e == null ? 0 : e + borne(cote.t, -1, cote.duree)))); } else if (H.rejeu) { tRejeu += dt * vite; if (tRejeu > H.duree() + 1.5) tRejeu = 0; H.rejouer(tRejeu); }
        else { if (!H.fini || attente < 3) H.avancer(dt * vite * lent, vite > 1 ? 30 : 22); if (H.fini) { const a = attente; attente += dt; if (mode === 'prix' && a < 2.5 && attente >= 2.5) finir(); if (mode === 'promenade' && !H.vu && attente > 1.5) { H.vu = true; const r = H.coureurs[0].suivi.resume(), f = r.franchis[r.franchis.length - 1]; if (r.arrive == null) ctx.message((H.assiste ? 'Essai aidé. ' : '') + (f ? 'Il a passé « ' + f.nom.toLowerCase() + ' », puis ' + cm(r.au) + '. ' : cm(r.loin) + ' sur trois mètres cinquante. ') + 'Il se repose un peu.', 5); } if (mode === 'promenade' && attente > 8) promener(solo); if (mode === 'ecole' && attente > 1.4 && !ecole.calcul) suivante(); } }
        const arr = !H.rejeu && !cote && H.coureurs.find((c) => c.suivi.arrive != null && !c.fete); if (arr) { arr.fete = true; if (g.MENU && g.MENU.reussir) g.MENU.reussir('salon'); if (!H.coureurs.some((c) => c !== arr && c.fete)) { fete = { t: 0, i: arr.i }; const s = arr.suivi; ctx.message((H.assiste ? 'Essai aidé, mais quel voyage. ' : '') + arr.nom + ' touche le bouton de nacre : ' + sec(s.arrive) + ', ' + (s.chutes ? s.chutes + (s.chutes > 1 ? ' chutes' : ' chute') : 'pas une chute') + '.', 7); } }
        if (mode === 'prix' && vue.auto > 0 && !H.rejeu && (vue.auto -= dt) <= 0) { voir = 'suivre'; ctx.actualiser(); }
        // qui suit-on ? celui qu'on a touché, sinon la tête, sans changer d'avis à chaque instant
        if (mode === 'prix' && !choisiParDoigt && !H.rejeu) { vue.tq = (vue.tq || 0) + dt; if (vue.tq > 3) { vue.tq = 0; const l = H.coureurs.filter((c) => !c.fini), b = l.length ? l.reduce((a, c) => (c.suivi.x > a.suivi.x + 4 ? c : a), l.includes(H.coureurs[qui]) ? H.coureurs[qui] : l[0]) : null; if (b) qui = b.i; } }
        H.image(dt);
        if (fete && fete.t < 6) H.camera({ mode: 'suivre', qui: fete.i, dt, large: ctx.taille()[0] < ctx.taille()[1] ? 13 : 19, vite: 1.6 });
        else H.camera({ mode: voir, qui: mode === 'ecole' ? 0 : qui, dt, coupe, x: cote ? (cote.p.x0 + cote.p.x1) / 2 : 0, l: cote ? cote.p.x1 - cote.p.x0 : 0, vite: voir === 'suivre' ? 3.4 : 1.8 }); coupe = false;
        if (D.reflet) D.reflet(scene, H.coureurs[qui] && H.coureurs[qui].figurine.visible ? H.coureurs[qui].figurine : null, dt); if ((vue.k = (vue.k || 0) + 1) % 6 === 0) majFil();
      },
      pointeur(type, e, x, y) {
        if (!H || mode === 'ranger') return; if (type === 'bas') { fiche.hidden = true; const r = scene.toucher(x, y); if (r) { const c = H.coureurs.find((q) => q.figurine === r.figurine); if (!c) return; if (H.coureurs.length > 1) { qui = c.i; choisiParDoigt = true; if (mode === 'prix') voir = 'suivre'; ctx.actualiser(); return; } if (H.rejeu || c.fini) return; prise = { c, id: e.pointerId, n: H.monde.saisir(c.acteur, r.piece, r.x, r.y) }; ctx.message('Essai aidé : celui-ci ne comptera pas.', 3); } else if (H.coureurs.length === 1 && !H.rejeu) { const p = scene.plan(H.coureurs[0].figurine, x, y); if (H.toucherObjet(0, p.x, p.y)) ctx.message('Essai aidé : celui-ci ne comptera pas.', 3); } } else if (prise && prise.id === e.pointerId) { if (type === 'bouge') { const p = scene.plan(prise.c.figurine, x, y); H.monde.bouger(p.x, Math.max(0.5, p.y), prise.n); } else { H.monde.lacher(prise.n); prise = null; } }
      },
      actions() {
        const A = (id, nom, faire, actif2, gris) => ({ id, nom, faire, actif: !!actif2, gris: !!gris }), rapide = A('vite', vite > 1 ? 'Vitesse normale' : 'Plus vite', () => { vite = vite > 1 ? 1 : 2; }, vite > 1);
        if (mode === 'ranger') { const s = bac && bac.selection().length; return s ? [A('double', 'Dupliquer', pile(() => { bac.dupliquer(); changer('double'); })), A('tourne', 'Retourner', pile(() => { bac.pivoter(180); })), A('ote', 'Retirer', () => bac.supprimer()), A('annule', 'Annuler', () => bac.annuler()), A('pret', 'Essayer', () => promener())] : [A('ajoute', 'Ajouter', ajouter), A('annule', 'Annuler', () => bac.annuler(), 0, !(bac && bac.peutAnnuler())), A('neuf', 'Tout remettre', () => { bac.memoriser(); charger(P.decouverte()); }), A('garde', 'Garder ce salon', () => { const p = ML.copie(parcours); p.nom = 'Salon ' + (mem.parcours.length + 1); mem.parcours.push(p); while (mem.parcours.length > 12) mem.parcours.shift(); mem.sauver(); ctx.message('« ' + p.nom + ' » est gardé.'); }), A('pret', 'Essayer', () => promener())]; }
        if (mode === 'ecole') return [A('dix', ecole && ecole.calcul && ecole.file ? 'Ils cherchent…' : 'Passer 10 générations', () => { ecole.file += 10; suivante(); }, 0, !ecole || ecole.calcul), A('retour', 'Repartir du fauteuil', repartir, 0, !(ecole && ecole.L.record)), rapide, A('fin', 'Arrêter', () => promener(ecole && ecole.c))];
        if (mode === 'prix') return [A('vue', cote ? 'Le classement' : voir === 'tous' ? 'Suivre' : voir === 'entiere' ? 'Tous ensemble' : 'Course entière', () => { if (cote) { cote = null; podium.hidden = false; voir = 'suivre'; coupe = true; return; } vue.auto = 0; voir = voir === 'tous' ? 'suivre' : voir === 'entiere' ? 'tous' : 'entiere'; coupe = true; }), rapide, A('encore', 'Recommencer', () => (court ? duel(court, choisis.find((q) => !q.ancetre) || choisis[0]) : prix(choisis))), A('qui', 'Qui part ?', inviter), A('fin', 'Un seul à la fois', () => promener(choisis[qui]))];
        return [A('prix', 'Le Grand Prix', () => prix(parDefaut())), A('qui', 'Qui part ?', inviter), A('ecole', 'S’entraîner', () => { const c = H.coureurs[0], l = H.terrain.passages, r = c.suivi.franchis.map((f) => f.id), p = l.find((q) => !r.includes(q.id)) || l[0]; if (p) toucherPassage(p); else ctx.message('Il n’y a aucun passage dans ce salon.'); }), A('range', 'Ranger le salon', ranger), rapide];
      },
      voir(id) { if (id === 'prix') prix(parDefaut()); else if (id === 'ranger') ranger(); else if (P.meubles[id]) { const p = H.terrain.passages.find((q) => q.sorte === id); if (p) toucherPassage(p); } },
      // pour les essais et le cinéma
      get etat() { return { mode, voir, qui, H, ecole, bac, parcours, vite, cote }; }, comparer: (id) => comparer(H.terrain.passages.find((p) => p.id === id)), entrainer: (id) => { const c = H.coureurs[0].coureur; entrainer(H.terrain.passages.find((p) => p.id === id), c); }, promener, prix, ranger, inviter, duel: (id, c) => duel(P.terrain(parcours).passages.find((p) => p.id === id), c || candidatsDe().find((q) => q.salon && q.pens === 'galet')), candidats: candidatsDe,
    };
    return vue;
  } };
})(typeof window !== 'undefined' ? window : globalThis);
