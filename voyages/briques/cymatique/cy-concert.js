/* La Note qu'on peut ramasser — le concert : les quatre instruments posés dans la même pièce, sous la même note
   (chacun la transpose à sa façon, et c'est dit). La pièce est peinte par cy-salle.js ; les instruments s'y dessinent
   détourés (ctx.detoure), sous la lumière qu'elle leur prête (ctx.lumiere). Une vague part sur la table à chaque
   note nouvelle et chacun la reçoit avec un peu de retard. Toucher un instrument le rapproche : lui seul passe en
   pleine finesse et reçoit les gestes. Ce sont les mêmes instruments, avec leur sable et leurs réglages. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {});
  CY.bancs = CY.bancs || {};
  const el = (b, c, t) => CY.el(b, c, t);
  const ORDRE = ['flammes', 'plaque', 'cuve', 'verre'];
  const NOMS = { flammes: 'Les flammes', plaque: 'La plaque', cuve: 'La cuve', verre: 'Les verres' };
  const PLAN = { flammes: 1, plaque: 2, cuve: 2, verre: 3 };      // du fond vers l'avant
  const COTE_MIN = 200;                       // en dessous, l'instrument est dessiné plus grand puis réduit
  const LAMPE = [1.0, 0.74, 0.5];

  // la place de chacun, en px : des plans sur la table (au fond les flammes, devant les verres)
  function disposition(L, zt, zh, couche, proche) {
    const yb = zt + zh * (couche ? 0.36 : 0.27);
    const R = (x, y, l, h) => ({ x: x * L, y, l: l * L, h });
    const autres = ORDRE.filter((id) => id !== proche);
    const d = {};
    if (proche) {
      if (couche) {
        d[proche] = R(0.24, zt, 0.76, zh * 1.04);
        autres.forEach((id, i) => { d[id] = R(0, zt + (zh * i) / 3, 0.25, zh / 3); });
      } else {
        d[proche] = R(0, zt + zh * 0.24, 1, zh * 0.8);
        autres.forEach((id, i) => { d[id] = R(i / 3, zt + zh * 0.01, 0.335, zh * 0.24); });
      }
    } else if (couche) {
      d.flammes = R(0.1, zt, 0.8, yb + zh * 0.09 - zt);
      d.plaque = R(-0.005, yb + zh * 0.04, 0.37, zh * 0.58);
      d.cuve = R(0.635, yb + zh * 0.04, 0.37, zh * 0.58);
      d.verre = R(0.27, yb - zh * 0.01, 0.46, zh * 0.7);
    } else {
      d.flammes = R(0, zt, 1, yb + zh * 0.075 - zt);
      d.plaque = R(-0.02, yb + zh * 0.045, 0.57, zh * 0.35);
      d.cuve = R(0.47, yb + zh * 0.065, 0.54, zh * 0.35);
      d.verre = R(-0.06, yb + zh * 0.235, 1.12, zh * 0.52);
    }
    return { places: d, bord: yb };
  }

  CY.bancs.concert = {
    id: 'concert', nom: 'Le concert', phrase: 'La même note, quatre réponses.',
    creer(hote, ctx) {
      const app = ctx.app, noyau = ctx.noyau;
      hote.classList.add('cy-salle');
      const salle = CY.salle(hote, app.scene);
      const calque = el('div', 'cy-calque');
      let tuiles = [], proche = null, L = 300, H = 600, actif = false, image = 0, vuNote = '', vuePlage = '', ramasse = 0, salleDt = 0;
      let zt = 0, zb = 0, onde = { f: 0, id: '', depuis: 9, source: null }, feu = null, accord = 0, tube = null, recale = 0;

      const presents = () => ORDRE.filter((id) => CY.bancs[id]);

      function prendre() {
        tuiles = [];
        calque.textContent = '';
        salle.placerVoile();
        app.scene.appendChild(calque);
        for (const id of presents()) {
          const r = app.instanceDe(id);
          if (!r || r.def.bouchon) continue;
          const zone = el('button', 'cy-tuile-zone'); zone.type = 'button'; zone.setAttribute('aria-label', 'Rapprocher : ' + NOMS[id]);
          const nom = el('div', 'cy-tuile-nom'), fort = el('strong', null, NOMS[id]), dit = el('small');
          const entrer = el('button', 'cy-tuile-entrer', 'Ouvrir'); entrer.type = 'button';
          nom.append(fort, dit, entrer);
          zone.onclick = () => { if (Date.now() - ramasse > 900) rapprocher(id); };
          entrer.onclick = () => app.ouvrir(id);
          fort.onclick = () => rapprocher(proche === id ? null : id);
          calque.append(zone, nom);
          r.hote.classList.add('cy-tuile', 'on');
          tuiles.push({ id, r, zone, nom, dit, marges: { haut: 0, bas: 0, gauche: 0, droite: 0 }, lumiere: { couleur: LAMPE.slice(), dir: [0, 0.6, -0.8], force: 1 }, attente: 0, retard: 0, pose: null });
        }
      }
      function rendre() {
        // le tube reprend sa longueur, si personne ne l'a touchée depuis
        const fl = tuiles.find((t) => t.id === 'flammes');
        if (fl && tube) try { if (Math.abs(fl.r.inst.etat().L - tube.mise) < 0.002) fl.r.inst.regler('L', tube.avant); } catch (e) { console.error(e); }
        tube = null;
        for (const t of tuiles) {
          t.r.inst.actif(false);
          t.r.ctx.compact = false; t.r.ctx.detoure = undefined; t.r.ctx.lumiere = undefined; t.r.ctx.marges = app.marges;
          t.r.hote.classList.remove('cy-tuile', 'on', 'proche');
          t.r.hote.style.cssText = '';
        }
        noyau.retard = 0;
        tuiles = []; calque.remove(); salle.retirerVoile();
      }

      // où l'instrument touche la table : son emprise s'il la donne, sinon le bas de sa case
      function poser(t) {
        const b = t.boite;
        let e = null;
        try { e = t.r.inst.emprise ? t.r.inst.emprise() : null; } catch (err) { console.error(err); }
        if (e && e.length) {
          let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
          for (const f of e) {
            const pts = f.forme === 'ellipse' ? [[f.cx - f.rx, f.cy - f.ry], [f.cx + f.rx, f.cy + f.ry]] : f.points;
            for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
          }
          const k = 1 / t.s;
          return { x: b.x + ((x0 + x1) / 2) * k, y: b.y + (y1 - (y1 - y0) * 0.25) * k, l: (x1 - x0) * k, p: Math.max(6, (y1 - y0) * 0.3 * k) };
        }
        const part = t.id === 'flammes' ? [0.93, 0.92, 0.05] : t.id === 'verre' ? [0.84, 0.62, 0.11] : [0.66, 0.72, 0.2];
        return { x: b.x + b.l / 2, y: b.y + b.h * part[0], l: b.l * part[1], p: b.h * part[2] };
      }

      // aucun bord de case ne doit se voir : chaque couche détourée fond avant ses bords, à partir de ce qu'elle occupe
      function fondre(t) {
        if (t.id === 'flammes') return;                      // le tube a son propre fondu (feuille de style)
        const rl = t.boite.l * t.s, rh = t.boite.h * t.s;
        let x0 = 0.14, x1 = 0.86, y1 = 0.8;
        try {
          const e = t.r.inst.emprise ? t.r.inst.emprise() : null;
          if (e && e.length) {
            let a = 1e9, b = -1e9, c = -1e9;
            for (const q of e) for (const [x, y] of q.forme === 'ellipse' ? [[q.cx - q.rx, q.cy - q.ry], [q.cx + q.rx, q.cy + q.ry]] : q.points) { a = Math.min(a, x); b = Math.max(b, x); c = Math.max(c, y); }
            x0 = CY.borne(a / rl, 0.06, 0.18); x1 = CY.borne(b / rl, 0.82, 0.94); y1 = CY.borne(c / rh, 0.66, 0.9);
            t.pied = c / t.s;
          }
        } catch (err) { console.error(err); }
        const pc = (v) => (100 * v).toFixed(1) + '%';
        const masque = 'linear-gradient(to right, transparent 0, rgba(0,0,0,.45) ' + pc(x0 * 0.6) + ', #000 ' + pc(x0 + 0.03) + ', #000 ' + pc(x1 - 0.03) + ', rgba(0,0,0,.45) ' + pc(1 - (1 - x1) * 0.6) + ', transparent 100%), '
          + 'linear-gradient(to bottom, transparent 0, #000 10%, #000 ' + pc(y1) + ', rgba(0,0,0,.35) ' + pc(y1 + (1 - y1) * 0.5) + ', transparent 99%)';
        const st = t.r.hote.style;
        st.webkitMaskImage = masque; st.webkitMaskComposite = 'source-in'; st.maskImage = masque; st.maskComposite = 'intersect';
      }

      function placer() {
        if (!tuiles.length) return;
        const m = app.marges;
        zt = (m.haut || 0) + 20; zb = H - (m.bas || 0) + 10;
        const zh = Math.max(220, zb - zt), couche = L > H;
        const d = disposition(L, zt, zh, couche, proche);
        salle.peindre(L, H, { haut: zt, bord: d.bord });
        const fin = CY.dpr();
        for (const t of tuiles) {
          const b = (t.boite = d.places[t.id]), pres = t.id === proche;
          const s = (t.s = Math.max(1, COTE_MIN / Math.min(b.l, b.h)));
          Object.assign(t.r.hote.style, { left: b.x + 'px', top: b.y + 'px', width: b.l * s + 'px', height: b.h * s + 'px', right: 'auto', bottom: 'auto', transform: 'scale(' + 1 / s + ')', transformOrigin: '0 0', zIndex: String(pres ? 4 : PLAN[t.id]) });
          t.r.hote.classList.toggle('proche', pres);
          // le sujet reste à l'intérieur de sa case : rien ne doit être coupé par un bord
          const rl = b.l * s, rh = b.h * s, plein = t.id === 'flammes';
          Object.assign(t.marges, { haut: plein ? 0 : rh * 0.02, bas: plein ? 0 : rh * 0.07, gauche: plein ? 0 : rl * 0.03, droite: plein ? 0 : rl * 0.03 });
          Object.assign(t.r.ctx, { compact: !pres, detoure: true, lumiere: t.lumiere, marges: t.marges });
          // un seul instrument en pleine finesse
          try { t.r.inst.taille(Math.round(b.l * s), Math.round(b.h * s), pres ? fin : Math.max(0.6, Math.min(1.25, fin * 0.7)) / s); } catch (e) { console.error(e); }
          t.pose = poser(t);
          fondre(t);
          Object.assign(t.zone.style, { left: Math.max(0, b.x + b.l * 0.08) + 'px', top: b.y + b.h * 0.12 + 'px', width: b.l * 0.84 + 'px', height: b.h * 0.76 + 'px', zIndex: String(PLAN[t.id]) });
          t.zone.hidden = pres;
          nommer(t);
        }
        salle.posee(tuiles.map((t) => t.pose));
        vuNote = '';
        recale = 0.6;                                       // les cadrages se posent en quelques images
      }

      function nommer(t) {
        const b = t.boite, couche = L > H, pres = t.id === proche;
        // les noms là où ils ne cachent rien : au-dessus du tube ; sous la plaque et la cuve couché, au-dessus debout
        const sous = t.id === 'flammes' ? b.y - (couche ? 6 : 2) : t.id === 'verre' ? b.y + (t.pied || b.h * 0.86) + (couche ? 15 : 6) : couche ? b.y + b.h * 0.82 : b.y - 4;
        Object.assign(t.nom.style, { left: CY.borne(b.x + b.l / 2, 66, L - 66) + 'px', top: Math.min(pres ? b.y + b.h - (couche ? 76 : 70) : sous, zb - (t.id === 'verre' ? 8 : couche ? 40 : 30)) + 'px' });
        t.nom.classList.toggle('proche', pres);
      }

      function recaler() {
        for (const t of tuiles) { t.pose = poser(t); fondre(t); nommer(t); }
        salle.posee(tuiles.map((t) => t.pose));
      }

      // ouvrir sur une note que les QUATRE entendent franchement : celle qui amorce la figure de la cuve, là où la
      // plaque et les verres répondent ; le tube s'accorde ensuite dessus. La note réglée par la personne au concert revient.
      function accorder() {
        if (!app.noteLibre()) return;
        const tu = (id) => tuiles.find((t) => t.id === id);
        const P = tu('plaque'), C = tu('cuve'), V = tu('verre'), F = tu('flammes');
        const repond = (t, f) => {
          if (!t || !t.r.inst.reponse) return 0.5;
          try { return t.r.inst.reponse(f * Math.pow(2, CY.octaves(f, t.r.inst.plage))) || 0; } catch (e) { console.error(e); return 0; }
        };
        const germe = C ? app.noteCuve(C.r.inst) : 352;
        const cuve = (f) => (!C ? 0.5 : Math.abs(Math.log2((f * Math.pow(2, CY.octaves(f, C.r.inst.plage)) * 8) / germe)) < 0.04 ? 1 : 0.15);
        const vaut = (f) => 0.3 * Math.min(1, repond(P, f) * 1.6) + 0.25 * Math.min(1, repond(V, f) * 1.5) + 0.45 * cuve(f);
        const finir = () => {
          if (!actif) return;
          const f = noyau.molette.freq;
          if (C && cuve(f) === 1) app.reamorcer(C.r.inst);
          const M = CY.bancs.flammes && CY.bancs.flammes.modele;
          if (F && M && repond(F, f) < 0.9) {
            const fi = f * Math.pow(2, CY.octaves(f, F.r.inst.plage)), e = F.r.inst.etat(), c = M.GAZ[e.gaz].c, n = Math.max(1, Math.round((2 * 1.8 * fi) / c)), L2 = (n * c) / (2 * fi);
            if (L2 >= 0.9 && L2 <= 2.2) { F.r.inst.regler('L', L2); tube = { avant: tube ? tube.avant : e.L, mise: F.r.inst.etat().L }; }
          }
        };
        const sienne = app.choisie('concert');
        if (sienne != null) { app.glisser(sienne, '', finir); return; }
        const f0 = noyau.molette.freq;
        let f = f0, m = vaut(f0);
        for (const x of [germe, germe * 2, germe / 2]) if (x >= 140 && x <= 900 && vaut(x) - 0.02 * Math.abs(Math.log2(x / f0)) > m + 0.01) { m = vaut(x); f = x; }
        app.glisser(f, f === f0 ? '' : 'Accordé pour les quatre', finir);
      }

      function rapprocher(id) {
        proche = id && tuiles.some((t) => t.id === id) ? id : null;
        placer();
        noyau.emettre('resonances', { banc: 'concert' });
        noyau.geste();
      }

      function dire() {
        // la plage d'un instrument est vivante (le registre de l'eau la déplace)
        const p = tuiles.find((x) => x.id === proche), pl = p && p.r.inst.plage, clePlage = pl ? proche + pl.min + ':' + pl.max : '';
        if (clePlage !== vuePlage) { vuePlage = clePlage; noyau.emettre('resonances', { banc: 'concert' }); }
        const f = noyau.note.freq, cle = f.toFixed(0) + (proche || '') + tuiles.map((x) => (x.r.inst.plage ? x.r.inst.plage.min : 0)).join();
        if (cle === vuNote) return;
        vuNote = cle;
        for (const t of tuiles) {
          const k = CY.octaves(f, t.r.inst.plage), ici = f * Math.pow(2, k);
          t.dit.textContent = (k ? CY.mention(k) + '\n' : '') + Math.round(ici) + ' Hz';
        }
      }

      // la vague part d'où vient la note : du cristal qu'on frotte, sinon du bord de la table, devant toi
      function origine(id) {
        const v = id.indexOf('verre') === 0 && tuiles.find((t) => t.id === 'verre');
        return v ? { x: v.pose.x, y: v.pose.y } : { x: L / 2, y: zb + 6 };
      }
      function lancer(source, force) {
        onde.source = source; onde.depuis = 0;
        salle.onde(source, force);
        for (const t of tuiles) t.retard = salle.retard(source, t.pose.x, t.pose.y);
      }
      function guetter(dt) {
        const n = noyau.note, d = n.composantes[0];
        onde.depuis += dt;
        if (!d || n.amplitude < 0.08) { onde.f = 0; return; }
        const nouvelle = !onde.f || Math.abs(Math.log2(d.freq / onde.f)) > 0.018 || d.id !== onde.id;
        if (nouvelle && onde.depuis > 0.5) { onde.f = d.freq; onde.id = d.id; lancer(origine(d.id), 1); }
        else if (onde.depuis > 3.4) lancer(origine(d.id), 0.34);      // tant que la note tient, elle continue de partir
      }
      noyau.sur('frappe', (d) => {
        const t = actif && d.banc === 'plaque' && tuiles.find((x) => x.id === 'plaque');
        if (t) lancer({ x: t.pose.x, y: t.pose.y }, 0.5 + 0.5 * (d.force || 0.5));
      });

      // la lumière partagée : la lampe, et la lueur du feu qui vacille
      function eclairer() {
        const t = tuiles.find((x) => x.id === 'flammes');
        let f = null;
        if (t && t.r.inst.lueur) {
          const q = t.r.inst.lueur(), k = 1 / t.s;
          f = { x: t.boite.x + q.x * k, y: t.boite.y + q.y * k, couleur: q.couleur, force: q.force };
        }
        for (const u of tuiles) {
          const l = u.lumiere, c = f ? f.couleur : LAMPE, w = f ? CY.borne(0.35 + f.force * 0.8, 0, 0.85) : 0;
          for (let i = 0; i < 3; i++) l.couleur[i] = LAMPE[i] * (1 - w) + c[i] * w;
          l.force = 0.5 + (f ? f.force * 0.35 * (0.94 + 0.06 * Math.sin(image * 0.19 + 1)) : 0);
          l.dir[0] = f ? CY.borne(((f.x - u.pose.x) / L) * 1.4, -0.8, 0.8) : -0.4; l.dir[1] = 0.6; l.dir[2] = -0.8;
          // le flanc de la cuve regarde vers nous : la lueur, renvoyée par la table, l'atteint aussi
          if (u.id === 'cuve') { l.dir[0] = l.dir[0] < 0 ? -0.8 : 0.8; l.dir[2] = -0.2; l.force *= 1.35; }
        }
        return f;
      }

      return {
        taille(l, h) { L = l; H = h; if (actif) placer(); },
        image(t, dt) {
          if (!actif) return;
          image++;
          if (recale > 0) { recale -= dt; if (recale <= 0) recaler(); }
          if (accord > 0) { accord -= dt; if (accord <= 0) accorder(); }      // le temps que les modes soient là
          guetter(dt);
          feu = eclairer();
          const c = tuiles.find((x) => x.id === 'cuve');
          // la salle (deux toiles plein écran) : à chaque image pendant une vague, sinon une sur deux (la flamme n’y vacille que doucement)
          salleDt += dt;
          if (salle.ondes || image % 2) { salle.image(salleDt, feu, c && c.pose ? [c.pose] : null); salleDt = 0; }
          tuiles.forEach((tu, i) => {
            tu.attente = Math.min(0.5, tu.attente + dt);
            // le proche à chaque image ; les autres à tour de rôle
            if (proche ? tu.id !== proche && image % 3 !== i % 3 : image % 2 !== i % 2) return;
            noyau.retard = tu.retard;                                  // la note n'arrive qu'avec la vague
            try { tu.r.inst.image(t, tu.attente); }
            catch (e) { if (!tu.panne) { tu.panne = true; console.error(e); } }
            noyau.retard = 0;
            tu.attente = 0;
          });
          dire();
        },
        actif(oui) {
          if (oui === actif) return;
          actif = !!oui;
          app.scene.parentNode.classList.toggle('cy-au-concert', actif);
          if (actif) { onde = { f: 0, id: '', depuis: 9, source: null }; prendre(); for (const t of tuiles) t.r.inst.actif(true); placer(); accord = 0.5; } else rendre();
        },
        // les crans de la molette sont ceux de l'instrument qu'on a rapproché
        resonances() {
          const t = tuiles.find((x) => x.id === proche);
          if (!t || !t.r.inst.resonances) return [];
          const out = [];
          for (const r of t.r.inst.resonances()) for (let o = -6; o <= 6; o++) {
            const f = r.freq * Math.pow(2, -o);
            if (f >= CY.F_MIN && f <= CY.F_MAX && CY.octaves(f, t.r.inst.plage) === o) out.push({ freq: f, force: r.force });
          }
          return out;
        },
        reglages() { return proche ? [{ cle: 'ensemble', nom: 'Tous ensemble', type: 'action', acces: 'direct' }] : []; },
        regler(cle) { if (cle === 'ensemble') { rapprocher(null); noyau.emettre('reglages', { banc: 'concert' }); } },
        prereglages() {
          return [
            { id: 'ensemble', nom: 'La salle entière', phrase: 'Les quatre à égalité.' },
            { id: 'grave', nom: 'Une note grave', phrase: 'Le verre et la plaque la montent d’une octave.' },
            { id: 'aigue', nom: 'Une note aiguë', phrase: 'L’eau l’entend plusieurs octaves plus bas.' },
          ].concat(tuiles.map((t) => ({ id: t.id, nom: 'Près de : ' + NOMS[t.id].toLowerCase(), phrase: 'Ses gestes, et ses résonances à la molette.' })));
        },
        appliquer(id) {
          if (id === 'grave') noyau.regler({ freq: 110, active: true });
          else if (id === 'aigue') noyau.regler({ freq: 1320, active: true });
          else rapprocher(id === 'ensemble' ? null : id);
          noyau.emettre('reglages', { banc: 'concert' });
        },
        rapprocher,
        get proche() { return proche; },
        ramassable() { ramasse = Date.now() + 750; return true; },
        cadre: () => ({ x: 0, y: Math.max(0, zt - 30), l: L, h: Math.min(H, zb + 24) - Math.max(0, zt - 30) }),
        empreinte: () => ({ texte: 'les quatre instruments ensemble' }),
        etat() {
          const bancs = {};
          for (const t of tuiles) try { bancs[t.id] = t.r.inst.etat(); } catch (e) { console.error(e); }
          return { v: 1, proche, bancs };
        },
        async restaurer(e) {
          if (!e) return;
          for (const t of tuiles) if (e.bancs && e.bancs[t.id]) await t.r.inst.restaurer(e.bancs[t.id]);
          rapprocher(e.proche || null);
        },
        async photo(largeur) {
          const k = (largeur || 1600) / L;
          const c = document.createElement('canvas'); c.width = Math.round(L * k); c.height = Math.round(H * k);
          const g = c.getContext('2d');
          salle.dessinerFond(g, c.width, c.height);
          for (const t of tuiles.slice().sort((a, b) => (a.id === proche ? 4 : PLAN[a.id]) - (b.id === proche ? 4 : PLAN[b.id]))) {
            let p = null;
            try { p = await t.r.inst.photo(Math.round(t.boite.l * t.s * k / t.s)); } catch (e) { console.error(e); }     // un instrument en panne ne gâte pas la planche
            if (p) g.drawImage(p, Math.round(t.boite.x * k), Math.round(t.boite.y * k), Math.round(t.boite.l * k), Math.round(t.boite.h * k));
          }
          salle.dessinerVoile(g, c.width, c.height);
          return c;
        },
        sonde: () => ({ tuiles: tuiles.map((t) => ({ id: t.id, retard: t.retard, boite: t.boite, pose: t.pose, lumiere: t.lumiere })), ondes: salle.ondes, feu }),
        detruire() { this.actif(false); },
      };
    },
  };
})();
