/* Les maladroits — ml-plan.js : l'anatomie (JSON pur).
 *  ML.plan.contour(piece) → [[x,y]…] cm, repère de la pièce (forme libre, sinon silhouette du catalogue étirée à l × h) : LA silhouette commune à la physique et au rendu
 *  ML.plan.convexes(contour) → [[[x,y]…]…] morceaux convexes (12 sommets au plus, limite de planck)          ML.plan.masse(piece) → { kg, aire }
 *  ML.plan.arbre(plan) → { racine, ordre:[idPiece], parent:{id:{lien,parent}}, sous:{idLien:[pièces au-delà du lien]} }
 *  ML.plan.boite(plan) → { x0, y0, x1, y1 }   ML.plan.debout(plan) → hauteur (cm) du centre du corps au-dessus du point le plus bas, plan tel que dessiné
 *  ML.plan.verifier(plan) → { ok, soucis:[{ id, texte, reparer, grave }] }   ML.plan.reparer(plan) → plan neuf
 *  ML.plan.varier(plan, graine, ampleur=0.16) → plan neuf : pattes plus longues, plus courtes, plus fines (mêmes pièces, mêmes liens : la commande des parents reste valable)
 *  ML.plan.monde(piece, x, y) → [X,Y]   ML.plan.local(piece, X, Y) → [x,y]
 *  Lien `muscle`, `ressort`, `libre` : charnière, min et max en radians autour de la pose DESSINÉE (0). Avec `coulisse:<angle>` : piston selon cet angle, min et max en cm.
 *  `force` : couple le plus grand, en kg·cm (tenir `force` kilos au bout d'un bras de 1 cm) ; pour une coulisse, en kg. `vitesse` : rad/s ou cm/s au plus (facultatif). */
ML.brique('plan', function (ML) {
  'use strict';
  const { sin, cos } = ML.m;
  const P = (ML.plan = {});
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

  P.contour = (p) => {
    if (p.forme && p.forme.length > 2) return p.forme;
    const o = ML.objets[p.objet];
    const c = o ? o.contour : [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
    const m = p.miroir ? -1 : 1;
    const r = c.map(([x, y]) => [x * p.l * m, y * p.h]);
    return m < 0 ? r.reverse() : r;
  };
  P.monde = (p, x, y) => { const c = cos(p.a || 0), s = sin(p.a || 0); return [p.x + c * x - s * y, p.y + s * x + c * y]; };
  P.local = (p, X, Y) => { const c = cos(p.a || 0), s = sin(p.a || 0), dx = X - p.x, dy = Y - p.y; return [c * dx + s * dy, -s * dx + c * dy]; };

  const croix = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const aire = (c) => { let s = 0; for (let i = 0, j = c.length - 1; i < c.length; j = i++) s += c[j][0] * c[i][1] - c[i][0] * c[j][1]; return s / 2; };
  const convexe = (c) => { for (let i = 0, n = c.length; i < n; i++) if (croix(c[i], c[(i + 1) % n], c[(i + 2) % n]) < -1e-9) return false; return true; };
  const alleger = (c, max) => { // retire les sommets qui comptent le moins
    c = c.slice();
    while (c.length > max) {
      let k = 0, m = Infinity;
      for (let i = 0, n = c.length; i < n; i++) { const a = Math.abs(croix(c[(i + n - 1) % n], c[i], c[(i + 1) % n])); if (a < m) { m = a; k = i; } }
      c.splice(k, 1);
    }
    return c;
  };
  const dans = (a, b, c, p) => croix(a, b, p) >= 0 && croix(b, c, p) >= 0 && croix(c, a, p) >= 0;
  P.convexes = (contour) => {
    let c = contour.filter((p, i) => { const q = contour[(i + 1) % contour.length]; return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 1e-3; });
    if (aire(c) < 0) c = c.reverse();
    if (convexe(c)) return [alleger(c, 12)];
    c = alleger(c, 36);
    const tri = [], v = c.map((_, i) => i);
    let garde = 0;
    while (v.length > 3 && garde++ < 2000) { // oreilles
      let fait = false;
      for (let i = 0; i < v.length; i++) {
        const n = v.length, a = v[(i + n - 1) % n], b = v[i], d = v[(i + 1) % n];
        if (croix(c[a], c[b], c[d]) <= 1e-9) continue;
        if (v.some((k) => k !== a && k !== b && k !== d && dans(c[a], c[b], c[d], c[k]))) continue;
        tri.push([a, b, d]); v.splice(i, 1); fait = true; break;
      }
      if (!fait) { v.splice(0, 1); } // contour croisé : on abandonne un sommet plutôt que la pièce
    }
    if (v.length === 3 && croix(c[v[0]], c[v[1]], c[v[2]]) > 1e-9) tri.push(v.slice());
    // fusion des triangles voisins tant que l'union reste convexe
    let fus = true;
    while (fus) {
      fus = false;
      boucle: for (let i = 0; i < tri.length; i++) for (let j = i + 1; j < tri.length; j++) {
        const A = tri[i], B = tri[j];
        for (let k = 0; k < A.length; k++) {
          const a = A[k], b = A[(k + 1) % A.length], m = B.indexOf(b);
          if (m < 0 || B[(m + 1) % B.length] !== a) continue;
          const u = [];
          for (let q = 1; q <= A.length; q++) u.push(A[(k + q) % A.length]);        // de b à a
          for (let q = 2; q < B.length; q++) u.push(B[(m + q) % B.length]);          // de a (exclu) à b (exclu)
          if (u.length <= 12 && convexe(u.map((q) => c[q]))) { tri[i] = u; tri.splice(j, 1); fus = true; break boucle; }
        }
      }
    }
    return tri.map((t) => t.map((i) => c[i])).filter((t) => aire(t) > 1e-3);
  };
  // ——— de combien deux polygones convexes (ou presque) entrent l'un dans l'autre (cm)
  P.chevauche = (a, b) => {
    let m = Infinity;
    for (const q of [a, b]) for (let i = 0; i < q.length; i++) {
      const u = q[i], v = q[(i + 1) % q.length], x = v[1] - u[1], y = u[0] - v[0], n = Math.sqrt(x * x + y * y); if (n < 1e-9) continue;
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (const s of a) { const d = (s[0] * x + s[1] * y) / n; if (d < a0) a0 = d; if (d > a1) a1 = d; }
      for (const s of b) { const d = (s[0] * x + s[1] * y) / n; if (d < b0) b0 = d; if (d > b1) b1 = d; }
      const o = Math.min(a1 - b0, b1 - a0); if (o <= 0) return 0; if (o < m) m = o;
    }
    return m;
  };
  const dedans = (x, y, c) => { let d = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) if ((c[i][1] > y) !== (c[j][1] > y) && x < ((c[j][0] - c[i][0]) * (y - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]) d = !d; return d; };
  // part (0..1) de la pièce b couverte par la pièce a
  const couvert = (ca, cb) => {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0, k = 0;
    for (const [x, y] of cb) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const x = x0 + ((i + 0.5) / 7) * (x1 - x0), y = y0 + ((j + 0.5) / 7) * (y1 - y0); if (dedans(x, y, cb)) { n++; if (dedans(x, y, ca)) k++; } }
    return n ? k / n : 0;
  };
  // butées d'une charnière entre deux voisines du même côté : elle s'arrête avant que l'une passe à travers l'autre (jamais moins de 0,35 rad de chaque côté)
  P.butees = (pa, pb, l, min, max) => {
    const ca = P.contour(pa).map(([x, y]) => P.monde(pa, x, y)), cb = P.contour(pb).map(([x, y]) => P.monde(pb, x, y)), repos = couvert(ca, cb);
    const jusque = (fin) => {
      const sens = fin < 0 ? -1 : 1;
      for (let t = 0.35; t < Math.abs(fin); t += 0.15) {
        const c = cos(sens * (t + 0.15)), s = sin(sens * (t + 0.15)), tourne = cb.map(([x, y]) => [l.x + c * (x - l.x) - s * (y - l.y), l.y + s * (x - l.x) + c * (y - l.y)]);
        if (couvert(ca, tourne) - repos > 0.3) return sens * t;
      }
      return fin;
    };
    return [min < -0.35 ? jusque(min) : min, max > 0.35 ? jusque(max) : max];
  };
  P.masse = (p) => {
    const a = Math.abs(aire(P.contour(p))), m = ML.matieres[p.matiere] || ML.matieres.bois, o = ML.objets[p.objet];
    return { aire: a, kg: Math.max(0.0008, (a * (p.prof || 1) * (p.plein || (o && !p.forme ? o.plein : 0.7)) * m.densite) / 1000) };
  };
  P.racine = (plan) => {
    let r = null, m = -1;
    for (const p of plan.pieces) { const k = P.masse(p).kg * (p.role === 'corps' ? 1000 : 1) * (p.principal ? 1e6 : 1); if (k > m) { m = k; r = p; } }
    return r;
  };
  P.arbre = (plan) => {
    const r = P.racine(plan), parent = {}, ordre = [], vu = {}, file = r ? [r.id] : [];
    if (r) vu[r.id] = 1;
    while (file.length) {
      const id = file.shift(); ordre.push(id);
      for (const l of plan.liens) {
        const o = l.a === id ? l.b : l.b === id ? l.a : null;
        if (o == null || vu[o]) continue;
        vu[o] = 1; parent[o] = { lien: l.id, parent: id }; file.push(o);
      }
    }
    const sous = {};
    for (const l of plan.liens) sous[l.id] = [];
    for (const id of ordre) { let k = id; while (parent[k]) { sous[parent[k].lien].push(id); k = parent[k].parent; } }
    return { racine: r && r.id, ordre, parent, sous };
  };
  P.boite = (plan) => {
    const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const p of plan.pieces) for (const [x, y] of P.contour(p)) { const [X, Y] = P.monde(p, x, y); if (X < b.x0) b.x0 = X; if (X > b.x1) b.x1 = X; if (Y < b.y0) b.y0 = Y; if (Y > b.y1) b.y1 = Y; }
    return b;
  };
  P.debout = (plan) => { const r = P.racine(plan); return r ? r.y - P.boite(plan).y0 : 0; };

  // ——— contrôle et petites réparations
  const LIMITE = 26;
  P.verifier = (plan) => {
    const s = [], dit = (id, texte, reparer, grave) => s.push({ id, texte, reparer, grave: !!grave });
    if (!plan || !plan.pieces || !plan.pieces.length) return { ok: false, soucis: [{ id: 'vide', texte: 'Il n’y a encore rien sur la table.', reparer: null, grave: true }] };
    const par = {}; for (const p of plan.pieces) par[p.id] = p;
    if (!plan.pieces.some((p) => p.role === 'corps')) dit('sans-corps', 'Aucune pièce ne sert de corps : la plus lourde peut faire l’affaire.', { f: 'corps' });
    for (const p of plan.pieces) {
      if (![p.x, p.y, p.l, p.h].every((v) => typeof v === 'number' && isFinite(v))) dit('illisible:' + p.id, 'Une pièce est illisible.', { f: 'oter', piece: p.id }, true);
      else if (p.l < 0.3 || p.h < 0.3) dit('minuscule:' + p.id, 'Une pièce est si petite qu’elle passerait à travers la table.', { f: 'grossir', piece: p.id });
      else if (p.l > 24 || p.h > 24) dit('immense:' + p.id, 'Une pièce est trop grande pour la table.', { f: 'reduire', piece: p.id });
    }
    for (const l of plan.liens || []) {
      if (!par[l.a] || !par[l.b] || l.a === l.b) { dit('lien-perdu:' + l.id, 'Une articulation ne tient plus qu’une seule pièce.', { f: 'oter-lien', lien: l.id }, true); continue; }
      if (num(l.min, -1) > num(l.max, 1)) dit('butees:' + l.id, 'Les butées d’une articulation sont à l’envers.', { f: 'butees', lien: l.id });
    }
    const ar = P.arbre(plan), seules = plan.pieces.filter((p) => !ar.ordre.includes(p.id));
    for (const p of seules) dit('detachee:' + p.id, 'Une pièce n’est attachée à rien. On la relie à sa voisine ?', { f: 'relier', piece: p.id }, true);
    const muscles = (plan.liens || []).filter((l) => l.type === 'muscle');
    if (!muscles.length) dit('sans-muscle', 'Aucune articulation n’a de force : elle ne pourra que pendouiller.', { f: 'muscle' });
    else if (!seules.length) {
      const kg = plan.pieces.reduce((t, p) => t + P.masse(p).kg, 0), f = muscles.reduce((t, l) => t + (l.coulisse != null ? 0 : num(l.force, 0.3)), 0);
      if (f && f < kg * 0.9) dit('lourde', 'Elle est bien lourde pour ses petits muscles. Elle peut essayer quand même.', { f: 'renforcer', k: (kg * 1.6) / f });
      const bo = P.boite(plan), bras = Math.max(bo.x1 - bo.x0, bo.y1 - bo.y0);
      if (f > kg * bras * 6 && kg > 0) dit('nerveuse', 'Ses muscles sont si forts qu’elle sauterait au plafond.', { f: 'renforcer', k: (kg * bras * 3) / f });
    }
    if (plan.pieces.length > LIMITE) dit('nombreuse', 'Au-delà de ' + LIMITE + ' pièces, la table n’arrive plus à suivre.', null, true);
    if (!plan.yeux || !plan.yeux.length) dit('sans-yeux', 'Elle n’a pas d’yeux. Elle ne s’en plaint pas, mais deux yeux lui iraient bien.', { f: 'yeux' });
    return { ok: !s.some((x) => x.grave), soucis: s };
  };
  P.reparer = (plan, seulement) => {
    plan = ML.copie(plan); plan.liens = plan.liens || []; plan.yeux = plan.yeux || [];
    for (let tour = 0; tour < 4; tour++) {
      const { soucis } = P.verifier(plan); let fait = 0;
      for (const s of soucis) {
        const r = s.reparer; if (!r || (seulement && !seulement.includes(s.id))) continue;
        const p = plan.pieces.find((q) => q.id === r.piece), l = plan.liens.find((q) => q.id === r.lien); fait++;
        if (r.f === 'corps') P.racine(plan).role = 'corps';
        else if (r.f === 'oter') { plan.pieces = plan.pieces.filter((q) => q !== p); plan.liens = plan.liens.filter((q) => q.a !== r.piece && q.b !== r.piece); plan.yeux = plan.yeux.filter((q) => q.piece !== r.piece); }
        else if (r.f === 'grossir' && p) { const kl = Math.max(1, 0.32 / p.l), kh = Math.max(1, 0.32 / p.h); p.l *= kl; p.h *= kh; if (p.forme) p.forme = p.forme.map(([x, y]) => [x * kl, y * kh]); }
        else if (r.f === 'reduire' && p) { const k = 20 / Math.max(p.l, p.h); p.l *= k; p.h *= k; if (p.forme) p.forme = p.forme.map(([x, y]) => [x * k, y * k]); }
        else if (r.f === 'oter-lien') plan.liens = plan.liens.filter((q) => q !== l);
        else if (r.f === 'butees' && l) { const m = l.min; l.min = l.max; l.max = m; }
        else if (r.f === 'muscle') { const kg = plan.pieces.reduce((t, q) => t + P.masse(q).kg, 0); for (const q of plan.liens) { q.type = 'muscle'; q.force = (kg * 1.8) / plan.liens.length; } if (!plan.liens.length) fait--; }
        else if (r.f === 'renforcer') for (const q of plan.liens) { if (q.type === 'muscle' && q.coulisse == null) q.force = num(q.force, 0.3) * r.k; }
        else if (r.f === 'relier' && p) {
          const ar = P.arbre(plan); if (ar.ordre.includes(p.id)) continue;
          let m = Infinity, choix = null;
          for (const q of plan.pieces) if (ar.ordre.includes(q.id)) for (const [ax, ay] of P.contour(q)) for (const [bx, by] of P.contour(p)) {
            const A = P.monde(q, ax, ay), B = P.monde(p, bx, by), d = (A[0] - B[0]) ** 2 + (A[1] - B[1]) ** 2;
            if (d < m) { m = d; choix = { q, A, B }; }
          }
          if (choix) { // on rapproche la pièce (et ce qui y tient) jusqu'à toucher, puis on pose un muscle
            const bloc = {}, file = [p.id]; bloc[p.id] = 1;
            while (file.length) { const k = file.pop(); for (const q of plan.liens) { const o = q.a === k ? q.b : q.b === k ? q.a : null; if (o && !bloc[o]) { bloc[o] = 1; file.push(o); } } }
            const dx = choix.A[0] - choix.B[0], dy = choix.A[1] - choix.B[1];
            for (const q of plan.pieces) if (bloc[q.id]) { q.x += dx; q.y += dy; }
            for (const q of plan.liens) if (bloc[q.a] && bloc[q.b]) { q.x += dx; q.y += dy; }
            plan.liens.push({ id: 'l-' + p.id, a: choix.q.id, b: p.id, x: choix.A[0], y: choix.A[1], type: 'muscle', min: -1, max: 1, force: P.masse(choix.q).kg * 0.9 + 0.02 });
          }
        } else if (r.f === 'yeux') {
          const c = P.racine(plan), k = Math.min(c.l, c.h);
          plan.yeux.push({ piece: c.id, x: c.l * 0.2, y: c.h * 0.16, r: k * 0.17, cote: 1 }, { piece: c.id, x: c.l * 0.2 + k * 0.32, y: c.h * 0.13, r: k * 0.14, cote: 1 });
        } else fait--;
      }
      if (!fait) break;
    }
    return plan;
  };

  // ——— « les petits naissent différents »
  P.varier = (plan, graine, ampleur) => {
    const r = ML.hasard(graine), k = ampleur == null ? 0.16 : ampleur, n = ML.copie(plan), ar = P.arbre(plan);
    const avant = {}, apres = {}, el = {};
    for (const p of plan.pieces) avant[p.id] = p;
    for (const p of n.pieces) apres[p.id] = p;
    const liens = {}; for (const l of n.liens) liens[l.id] = l;
    for (const id of ar.ordre) {
      const p = apres[id], o = avant[id], petit = p.role === 'corps' ? 0.25 : 1;
      const f = [ML.borne(1 + r.n() * k * petit, 0.6, 1.6), ML.borne(1 + r.n() * k * 0.5 * petit, 0.7, 1.4)];
      if (p.role === 'corps' && p.forme) f[1] = f[0];
      el[id] = f; p.l = o.l * f[0]; p.h = o.h * f[1];
      if (o.forme) p.forme = o.forme.map(([x, y]) => [x * f[0], y * f[1]]);
      const q = ar.parent[id]; if (!q) continue;
      const l = liens[q.lien], lo = plan.liens.find((z) => z.id === q.lien), mere = avant[q.parent];
      const a = P.local(mere, lo.x, lo.y), b = P.local(o, lo.x, lo.y);
      const [X, Y] = P.monde(apres[q.parent], a[0] * el[q.parent][0], a[1] * el[q.parent][1]);
      l.x = X; l.y = Y;
      const c = cos(p.a || 0), s = sin(p.a || 0), bx = b[0] * f[0], by = b[1] * f[1];
      p.x = X - (c * bx - s * by); p.y = Y - (s * bx + c * by);
    }
    for (const y of n.yeux || []) { const f = el[y.piece]; if (f) { y.x *= f[0]; y.y *= f[1]; } }
    n.graine = graine;
    return n;
  };
}, { travail: true });
