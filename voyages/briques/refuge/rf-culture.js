/* Le refuge vivant — rf-culture.js (agent E) : rites et traditions qui mutent au fil des générations, découvertes,
   apprentissage social (observer, être enseigné, écouter un conte), oubli ; jeux sur les agrès naturels.

   Un rite est une suite de pas { a: action, f: forme, n: répétitions, m?: objet chanté } ; chaque créature porte SA
   version (c.rites[cle]). Pendant un rite, tout le monde suit la version de celui qui mène ; à la fin, les juvéniles la
   recopient (avec de petites erreurs), les adultes l'adoptent selon leur conformité et le prestige du meneur, les
   créatifs et les voyous innovent. La version la plus répandue est la tradition du village (monde.coutumes, genre
   'rite', valeur = la version, histoire = ses changements avec un texte lisible).
   Une découverte (c.savoirs[cle] = force) naît d'un essai sur un objet du décor ; elle se transmet, s'oublie si personne
   ne la pratique, et reçoit un mot de la langue (RF.langue.forger si la langue le propose).

   RF.culture.rite(monde, decor, cle, meneur, participants, centre) → déroulé { pas(dt) → true à la fin, version }
   RF.culture.essayer(monde, decor, c, objet, contexte)   essai d'un objet ({ agres } | { source } | { lieu } | { cellule })
   RF.culture.apprendre(monde, c, cle, force, maitre)     transmission d'une découverte
   RF.culture.jouerAgres(monde, decor, c, agres, t, dt)   mouvement de jeu sur un agrès → true quand le tour est fini
   RF.culture.familleAgres(agres) → 'balance' | 'glisse' | 'bascule' | 'guet' | 'rebond' | 'tourne' | 'pousse' |
                                    'franchir' | 'tunnel' | 'escalade' | 'plonge' | 'sautille' | 'chante' | 'joue'
   RF.culture.decrire(version) → « une ronde en étoile, trois rebonds, un chant » (pour le carnet et la chronique)
   RF.culture.pas(dt, monde, decor)                        oubli, tradition du village, transmission entre amis */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const MV = () => RF.mouvement;
  const E = () => RF.esprit;

  // ---------- rites ----------
  const ACTIONS = {
    //            durée d'une répétition, attrait pour un juvénile, pour un adulte
    ronde: { d: 4, juv: .55, adu: .55, txt: ['une ronde', 'deux rondes', 'trois rondes'] },
    rebond: { d: .9, juv: .95, adu: .35, txt: ['un rebond', 'deux rebonds', 'trois rebonds'] },
    tourne: { d: 1.6, juv: .8, adu: .4, txt: ['un tour sur soi', 'deux tours sur soi', 'trois tours sur soi'] },
    balance: { d: 1.6, juv: .35, adu: .65, txt: ['un balancement', 'deux balancements', 'trois balancements'] },
    silence: { d: 2.2, juv: .1, adu: .6, txt: ['un silence', 'un long silence', 'un très long silence'] },
    chant: { d: 2.6, juv: .5, adu: .8, txt: ['un chant', 'deux chants', 'un chant en canon'] },
    souffle: { d: 2, juv: .35, adu: .5, txt: ['un grand soupir', 'deux grands soupirs', 'trois grands soupirs'] },
    frotte: { d: 3, juv: .65, adu: .6, txt: ['tout le monde se serre', 'on se serre deux fois', 'on se serre trois fois'] },
    sautille: { d: .6, juv: .85, adu: .3, txt: ['des petits sauts', 'des petits sauts', 'beaucoup de petits sauts'] },
  };
  const FORMES_RITE = ['etoile', 'coeur', 'colonne', 'vague', 'galette', 'boule', 'arche'];
  const TXT_FORME = { etoile: 'en étoile', coeur: 'en cœur', colonne: 'tout droit', vague: 'en vague', galette: 'tout aplati', boule: 'en boule', arche: 'en arche' };
  const MOTS_CHANT = ['soleil', 'lune', 'fruit', 'nous', 'eau', 'ami', 'petit', 'bauge'];
  const NOMS_RITES = {
    'ouverture-festin': 'le rite d\u2019ouverture du festin', 'salut-du-soir': 'le salut du soir', 'naissance': 'le chant de naissance',
    'pluie': 'la fête de la première pluie', 'reconciliation': 'le rite de réconciliation', 'lune': 'la danse de la pleine lune',
  };
  // Proto-rites communs aux deux villages (ils divergent ensuite).
  const PROTO = {
    'ouverture-festin': [{ a: 'ronde', f: 'etoile', n: 1 }, { a: 'chant', f: 'colonne', n: 1, m: 'fruit' }],
    'salut-du-soir': [{ a: 'ronde', f: 'vague', n: 1 }, { a: 'chant', f: 'boule', n: 1, m: 'lune' }, { a: 'souffle', f: 'galette', n: 1 }],
    'naissance': [{ a: 'frotte', f: 'coeur', n: 1 }, { a: 'chant', f: 'etoile', n: 1, m: 'petit' }],
    'pluie': [{ a: 'tourne', f: 'etoile', n: 2 }, { a: 'rebond', f: 'boule', n: 2 }],
    'reconciliation': [{ a: 'frotte', f: 'vague', n: 1 }],
    'lune': [{ a: 'balance', f: 'vague', n: 2 }, { a: 'ronde', f: 'arche', n: 1 }],
  };
  const cloner = (v) => v.map((p) => Object.assign({}, p));
  const cleVersion = (v) => v.map((p) => p.a + '.' + p.f + '.' + p.n + (p.m ? '.' + p.m : '')).join('|');

  function decrire(v) {
    if (!Array.isArray(v) || !v.length) return 'rien du tout';
    return v.map((p) => {
      const A = ACTIONS[p.a]; if (!A) return p.a;
      const t = A.txt[clamp(p.n - 1, 0, 2)];
      return p.a === 'frotte' || p.a === 'silence' ? t : t + ' ' + (TXT_FORME[p.f] || '');
    }).join(', ').replace(/\s+,/g, ',').trim();
  }
  function duree(v) { let d = 0; for (const p of v) d += (ACTIONS[p.a] ? ACTIONS[p.a].d : 2) * (p.a === 'ronde' || p.a === 'chant' && p.n === 3 ? 1 : p.n); return d; }
  function attrait(v, c) {
    if (!v.length) return 0;
    const juv = c.stade === 'juvenile' || c.voyou;
    let s = 0; const vus = new Set();
    for (const p of v) { const A = ACTIONS[p.a]; s += A ? (juv ? A.juv : A.adu) * (1 + (p.n - 1) * .15) : .3; vus.add(p.a); }
    s /= v.length;
    s += vus.size * .05;                          // la variété plaît
    s -= Math.max(0, duree(v) - 13) * .03;         // trop long, on s'ennuie
    s -= Math.max(0, 2 - v.length) * .08;          // trop court, c'est vite fait
    return s;
  }

  // Une mutation : ajouter, retirer, inverser, changer le nombre, la forme ou le mot. Ce qu'on a découvert inspire.
  function muter(v, c, g) {
    v = cloner(v);
    const r = g.suivant();
    const inspi = [];
    if (c && c.savoirs) {
      if (c.savoirs['pierre-chante'] || c.savoirs['echo']) inspi.push('chant');
      if (c.savoirs['tourbillon']) inspi.push('tourne');
      if (c.savoirs['rebond-haut']) inspi.push('rebond');
      if (c.savoirs['plongeon']) inspi.push('sautille');
    }
    const actions = Object.keys(ACTIONS);
    const nouvelle = () => (inspi.length && g.suivant() < .6 ? g.choisir(inspi) : g.choisir(actions));
    if (r < .3 && v.length < 6) { v.splice(g.entier(v.length + 1), 0, { a: nouvelle(), f: g.choisir(FORMES_RITE), n: 1 + g.entier(3) }); }
    else if (r < .45 && v.length > 1) { v.splice(g.entier(v.length), 1); }
    else if (r < .58 && v.length > 1) { const i = g.entier(v.length - 1); [v[i], v[i + 1]] = [v[i + 1], v[i]]; }
    else if (r < .75) { const p = v[g.entier(v.length)]; p.n = clamp(p.n + (g.suivant() < .5 ? -1 : 1), 1, 3); }
    else if (r < .9) { const p = v[g.entier(v.length)]; p.f = g.choisir(FORMES_RITE); }
    else { const p = v.find((x) => x.a === 'chant') || v[g.entier(v.length)]; if (p.a === 'chant') p.m = g.choisir(MOTS_CHANT); else p.a = nouvelle(); }
    for (const p of v) if (p.a === 'chant' && !p.m) p.m = g.choisir(MOTS_CHANT);
    return v;
  }

  function versionDe(c, cle) {
    c.rites = c.rites || {};
    if (!c.rites[cle]) c.rites[cle] = cloner(PROTO[cle] || [{ a: 'ronde', f: 'boule', n: 1 }]);
    return c.rites[cle];
  }

  // Déroulé d'un rite : tout le monde suit la version du meneur, pas à pas.
  function rite(monde, decor, cle, meneur, participants, centre) {
    const g = E().alea(monde);
    let version = cloner(versionDe(meneur, cle));
    let innove = false;
    // le meneur créatif invente parfois une variante en plein rite
    if (g.suivant() < .03 + meneur.traits.creativite * .09 + (meneur.voyou ? .1 : 0)) { version = muter(version, meneur, g); innove = true; }
    const pasR = []; let t0 = 0;
    for (const p of version) { const d = (ACTIONS[p.a] ? ACTIONS[p.a].d : 2) * (p.a === 'ronde' || p.a === 'chant' && p.n === 3 ? 1 : p.n); pasR.push({ p, t0, t1: t0 + d }); t0 += d; }
    const total = t0 + 1;
    const n = participants.length;
    const rayon = Math.max(1.2, Math.min(5, .35 * n / Math.PI + .9));
    participants.forEach((c, i) => { c._rite = { ang: (i / Math.max(1, n)) * Math.PI * 2, r: rayon * (c.stade === 'juvenile' ? .75 : 1) }; });
    const joie = new Map();
    let t = 0, dernier = -1;
    const d = {
      version, innove, meneur: meneur.id, cle, total,
      pas(dt) {
        t += dt;
        const k = pasR.findIndex((s) => t >= s.t0 && t < s.t1);
        if (k !== dernier && k >= 0) {
          dernier = k;
          const s = pasR[k].p;
          if (s.a === 'chant') {
            E().parler(monde, decor, meneur, 'chanter', { objet: s.m, intensite: .7 });
            // les autres reprennent en canon (quelques voix)
            const voix = participants.filter((c) => c !== meneur && !c.voyou).slice(0, s.n === 3 ? 4 : 2);
            voix.forEach((c, i) => { c._chanteA = t + .6 * (i + 1); c._chanteM = s.m; });
          }
          if (s.a === 'souffle' && RF.emit) RF.emit('soupir', { acteurs: participants.map((c) => c.id), lieu: centre });
        }
        const s = k >= 0 ? pasR[k] : null;
        for (const c of participants) {
          if (c._absent) continue;
          const r = c._rite;
          let ang = r.ang, rr = r.r, haut = null;
          const f = {};
          if (s) {
            const u = (t - s.t0) / (s.t1 - s.t0);
            f[s.p.f] = .8;
            switch (s.p.a) {
              case 'ronde': ang += u * Math.PI * 2 * .5; break;
              case 'rebond': if (Math.floor((t - s.t0) / .9) !== c._rb) { c._rb = Math.floor((t - s.t0) / .9); MV().sauter(c, .35 + (c.savoirs && c.savoirs['rebond-haut'] ? .25 : 0)); } break;
              case 'sautille': if (Math.floor((t - s.t0) / .6) !== c._rb) { c._rb = Math.floor((t - s.t0) / .6); MV().sauter(c, .12); } break;
              case 'tourne': haut = (c._lacet0 ?? (c._lacet0 = c.lacet)) + u * Math.PI * 2 * s.p.n; f.tortillon = .4; break;
              case 'balance': ang += Math.sin(u * Math.PI * 2 * s.p.n) * .12; break;
              case 'frotte': rr *= 1 - .15 * Math.sin(u * Math.PI); c._blotti = true; break;
              case 'silence': break;
              case 'souffle': f.galette = .5 * Math.sin(u * Math.PI); break;
              case 'chant': f.colonne = Math.max(f.colonne || 0, .3); break;
              default: break;
            }
            if (s.p.a !== 'tourne') c._lacet0 = null;
            if (s.p.a !== 'frotte') c._blotti = false;
          }
          if (c._chanteA && t >= c._chanteA) { c._chanteA = 0; E().parler(monde, decor, c, 'chanter', { objet: c._chanteM, intensite: .5 }); }
          c._formeP = f;
          const px = centre.x + Math.cos(ang) * rr, pz = centre.z + Math.sin(ang) * rr;
          MV().tenir(c, { x: px, y: MV().sol(decor, px, pz), z: pz }, haut != null ? haut : Math.atan2(-(centre.z - pz), centre.x - px));
          joie.set(c.id, (joie.get(c.id) || 0) + dt);
        }
        if (t >= total) { finir(); return true; }
        return false;
      },
    };
    function finir() {
      // joie de chacun et transmission
      const S = monde.societe;
      let somme = 0;
      const comptes = new Map();
      for (const c of participants) { const k = cleVersion(versionDe(c, cle)); comptes.set(k, (comptes.get(k) || 0) + 1); }
      const kv = cleVersion(version);
      const part = (comptes.get(kv) || 0) / Math.max(1, participants.length);
      for (const c of participants) {
        if (c._absent) continue;
        c._formeP = null; c._blotti = false; c._lacet0 = null;
        const j = clamp(attrait(version, c) + (g.suivant() - .5) * .2);
        somme += j;
        c.humeur.plaisir = clamp(c.humeur.plaisir + j * .2);
        c.besoins.affection = clamp(c.besoins.affection + .15);
        c.besoins.estime = clamp(c.besoins.estime + .05);
        const v = versionDe(c, cle);
        if (cleVersion(v) === kv) continue;
        if (c.stade === 'juvenile') {
          c.rites[cle] = g.suivant() < .12 ? muter(version, c, g) : cloner(version);
        } else if (c.voyou) {
          if (g.suivant() < .2 * (.5 + c.traits.creativite)) c.rites[cle] = muter(v, c, g);
        } else {
          const prestige = E().lien(c, meneur).resp;
          const pAdopte = .12 + .35 * c.traits.conformite * part + .3 * prestige + (j - .5) * .4;
          if (g.suivant() < pAdopte) c.rites[cle] = cloner(version);
          else if (g.suivant() < .025 * c.traits.creativite) c.rites[cle] = muter(v, c, g);
        }
      }
      const joieMoy = somme / Math.max(1, participants.length);
      // danser ensemble rapproche : chacun se lie un peu à ses deux voisins de ronde
      for (let i = 0; i < participants.length; i++) {
        const c = participants[i], o = participants[(i + 1) % participants.length];
        if (c !== o && !c._absent && !o._absent) E().renforcer(c, o, 'ami', .025 + joieMoy * .02, .9);
      }
      // un rite joyeux grandit le meneur ; une innovation qui plaît se répand
      for (const c of participants) if (c !== meneur) E().renforcer(c, meneur, 'resp', (joieMoy - .45) * .1, 0);
      E().pratiquer(meneur, 'danser', .05 + (joieMoy > .5 ? .03 : 0));
      if (innove && joieMoy > .5) meneur.rites[cle] = cloner(version);
      if (S) { S.stats.rites = (S.stats.rites || 0) + 1; }
      d.joie = joieMoy;
      tradition(monde, cle, innove ? meneur : null, joieMoy);
    }
    return d;
  }

  // La tradition du village : la version la plus répandue. On note ses changements (avec la génération).
  function tradition(monde, cle, innovateur, joie) {
    const comptes = new Map(); let total = 0;
    for (const c of monde.creatures) { if (c._absent || !c.rites || !c.rites[cle]) continue; const k = cleVersion(c.rites[cle]); const e = comptes.get(k) || { n: 0, v: c.rites[cle] }; e.n++; comptes.set(k, e); total++; }
    if (!total) return;
    let best = null; for (const e of comptes.values()) if (!best || e.n > best.n) best = e;
    let q = (monde.coutumes || []).find((x) => x.genre === 'rite' && x.cle === cle);
    if (!q) { q = { id: 'rite-' + cle, genre: 'rite', cle, nom: NOMS_RITES[cle] || cle, force: .7, valeur: cloner(best.v), histoire: [] }; monde.coutumes.push(q); }
    const avant = Array.isArray(q.valeur) && q.valeur.length && typeof q.valeur[0] === 'object' ? cleVersion(q.valeur) : null;
    const apres = cleVersion(best.v);
    q.part = Math.round(best.n / total * 100) / 100;
    if (avant === apres) { if (!q.histoire.length) q.histoire.push(entree(monde, best.v, null)); return; }
    const jour = monde.temps.jour;
    const dernier = q.histoire[q.histoire.length - 1];
    if (avant && (best.n / total < .34 || (dernier && jour - dernier.jour < 1))) return;
    q.valeur = cloner(best.v);
    q.nom = NOMS_RITES[cle] || cle;
    q.histoire.push(entree(monde, best.v, innovateur));
    if (q.histoire.length > 40) q.histoire.splice(1, 1);
    if (avant && RF.societe && RF.societe.noter) {
      const nom = NOMS_RITES[cle] || cle;
      RF.societe.noter(monde, 'coutume:change', innovateur ? [innovateur.id] : [], (nom[0].toUpperCase() + nom.slice(1)) + ' change : désormais ' + decrire(best.v) + '.', 2, { cle, valeur: q.valeur, avant: q.histoire.length > 1 ? q.histoire[q.histoire.length - 2].valeur : null, genre: 'rite', fort: true });
    }
  }
  function entree(monde, v, innov) {
    const gen = RF.societe && RF.societe.generation ? RF.societe.generation(monde) : 0;
    return { jour: Math.round(monde.temps.jour * 10) / 10, generation: gen, valeur: cloner(v), texte: 'Génération ' + (gen + 1) + ' : ' + decrire(v) + '.', par: innov ? innov.nom : null };
  }

  // ---------- découvertes ----------
  // objet : famille d'agrès, 'source', 'cellule', 'lieu' ; cond(x) facultative ; texte pour la chronique (« X a découvert que … »).
  const DECOUVERTES = [
    { cle: 'secouer-arbre', nom: 'Secouer l\u2019arbre', objet: ['source'], texte: 'en se cognant doucement contre l\u2019arbre, les fruits tombent tout seuls' },
    { cle: 'porter-coupe', nom: 'Porter les fruits en coupe', objet: ['source'], texte: 'en se creusant en coupe, on rapporte deux fruits à la fois' },
    { cle: 'empiler', nom: 'Empiler des galets', objet: ['escalade', 'source'], texte: 'en empilant des galets, on attrape les fruits tout en haut' },
    { cle: 'creuser-chambre', nom: 'Creuser une chambre', objet: ['cellule'], texte: 'on peut creuser une nouvelle chambre au fond du nid' },
    { cle: 'boucher', nom: 'Boucher l\u2019entrée quand il pleut', objet: ['cellule'], cond: (x) => x.monde.meteo && x.monde.meteo.type !== 'beau', texte: 'on peut boucher l\u2019entrée du nid quand il pleut' },
    { cle: 'pierre-chante', nom: 'La pierre qui chante', objet: ['chante'], texte: 'la pierre chante quand on roule dans son trou' },
    { cle: 'echo', nom: 'L\u2019écho dans la roche', objet: ['guet', 'tunnel'], texte: 'la voix revient en écho dans le creux de la roche' },
    { cle: 'rebond-haut', nom: 'Rebondir très haut', objet: ['rebond', 'bascule'], texte: 'on rebondit trois fois plus haut en tombant tout rond' },
    { cle: 'luge', nom: 'Glisser tout plat', objet: ['glisse'], texte: 'on glisse bien plus vite en se faisant tout plat' },
    { cle: 'tourbillon', nom: 'Le vertige qui fait rire', objet: ['tourne'], texte: 'tourner sur soi donne un vertige qui fait rire' },
    { cle: 'fumee', nom: 'La boule qui fume', objet: ['pousse'], texte: 'la grosse boule souffle un petit nuage quand on la pousse' },
    { cle: 'plongeon', nom: 'Plonger dans les feuilles', objet: ['plonge', 'sautille'], texte: 'on peut plonger dans les feuilles sans se faire mal' },
    { cle: 'pont-arche', nom: 'Faire le pont pour les petits', objet: ['franchir', 'tunnel'], texte: 'en se faisant arche, on aide les petits à passer' },
    { cle: 'ombre', nom: 'La sieste à l\u2019ombre', objet: ['lieu'], cond: (x) => E().moment(x.monde).midi, texte: 'la sieste est plus douce à l\u2019ombre de la paroi' },
    { cle: 'pierre-chaude', nom: 'La pierre qui garde la chaleur', objet: ['guet', 'lieu'], cond: (x) => { const h = E().moment(x.monde).h; return h > .7 && h < .9; }, texte: 'la pierre garde la chaleur du soleil jusqu\u2019au soir' },
    { cle: 'lucioles', nom: 'Les lucioles qui suivent le chant', objet: ['lieu'], cond: (x) => E().moment(x.monde).nuit, texte: 'les lucioles suivent celui qui chante' },
    // l'aire de jeux : ces trois-là viennent en jouant (rf-agres.js)
    { cle: 'planer', nom: 'Planer comme un écureuil', objet: [], texte: 'en s\u2019étalant tout plat, on plane longtemps avant de se poser' },
    { cle: 'catapulte', nom: 'La catapulte', objet: [], texte: 'quand un gros saute sur la planche, les petits s\u2019envolent' },
    { cle: 'train', nom: 'Le train du toboggan', objet: [], texte: 'à la queue leu leu, on glisse tous ensemble' },
  ];
  const PAR_CLE = {}; DECOUVERTES.forEach((d) => (PAR_CLE[d.cle] = d));

  function familleAgres(ag) {
    if (!ag) return 'joue';
    if (ag.famille) return ag.famille;
    const t = String(ag.type || ag.id || '').toLowerCase();
    const T = [
      [/balan|liane|racine/, 'balance'], [/tobog|coulee|glissi|luge/, 'glisse'], [/bascul|branlan|branche/, 'bascule'],
      [/guet|dalle|souche|surplomb|perch|promontoire/, 'guet'], [/rebond|champignon|trampo/, 'rebond'], [/tourni|tourbil|nenuphar/, 'tourne'],
      [/ballon|coloquinte|vesse|boule|balle/, 'pousse'], [/arche/, 'franchir'], [/tunnel|tronc|terrier/, 'tunnel'], [/ebouli|galet|empil|cube/, 'escalade'],
      [/feuill|plong/, 'plonge'], [/gue|pierres/, 'sautille'], [/chant|sonnant/, 'chante'], [/manege/, 'tourne'], [/^pont|marche|passage/, 'passage'],
    ];
    for (const [re, f] of T) if (re.test(t)) return f;
    return 'joue';
  }

  function connaissent(monde, cle) { let n = 0; for (const c of monde.creatures) if (!c._absent && c.savoirs && c.savoirs[cle] > .1) n++; return n; }

  function essayer(monde, decor, c, objet, contexte) {
    const x = { monde, decor };
    const fam = objet.agres ? familleAgres(objet.agres) : objet.source ? 'source' : objet.cellule ? 'cellule' : 'lieu';
    const g = E().alea(monde);
    c.savoirs = c.savoirs || {};
    for (const d of DECOUVERTES) {
      if (!d.objet.includes(fam)) continue;
      if (d.cond && !d.cond(x)) continue;
      if (c.savoirs[d.cle] > .1) { pratiquer(monde, c, d.cle); continue; }
      const deja = connaissent(monde, d.cle) > 0;
      const t = c.traits;
      let p = (deja ? .03 : .012) * (.3 + t.curiosite) * (.5 + t.creativite) * (c.voyou ? 2 : 1) * (c.stade === 'ancien' ? .6 : c.stade === 'juvenile' ? 1.2 : 1);
      if (contexte === 'farce') p *= 1.5;
      if (g.suivant() < p) decouvrir(monde, c, d, !deja);
    }
  }
  function decouvrir(monde, c, d, premiere) {
    c.savoirs[d.cle] = .7;
    E().souvenir(c, 'decouverte', d.cle, 1, monde);
    c.besoins.curiosite = 1; c.besoins.estime = clamp(c.besoins.estime + .3);
    c.humeur.plaisir = clamp(c.humeur.plaisir + .3); c.herisse = .5;
    E().cri(monde, c, 'joie', .8);
    if (!premiere) return;
    let rec = (monde.decouvertes || []).find((x) => x.cle === d.cle);
    const gen = RF.societe && RF.societe.generation ? RF.societe.generation(monde) : 0;
    if (!rec) { rec = { id: 'd' + ((monde.decouvertes || []).length + 1), cle: d.cle, jour: Math.round(monde.temps.jour * 10) / 10, par: c.nom, parId: c.id, generation: gen, texte: d.texte, fois: 1 }; monde.decouvertes.push(rec); }
    else { rec.fois = (rec.fois || 1) + 1; rec.perdue = false; rec.retrouvee = Math.round(monde.temps.jour * 10) / 10; rec.parRetrouvee = c.nom; }
    try { if (RF.langue && RF.langue.forger) RF.langue.forger(monde, d.cle, c); } catch (e) { /* langue sans mots nouveaux */ }
    const S = monde.societe; if (S) S.stats.decouvertes = (S.stats.decouvertes || 0) + 1;
    rec.nom = d.nom;
    if (RF.societe && RF.societe.noter) RF.societe.noter(monde, 'decouverte', [c.id], (rec.fois > 1 ? c.nom + ' retrouve un savoir oublié : ' + d.texte : c.nom + ' a découvert ' + (/^[aeiouéèêàâîôûy]/i.test(d.texte) ? 'qu\u2019' : 'que ') + d.texte) + '.', 2, { cle: d.cle, nom: d.nom, lieu: { x: c.x, y: c.y, z: c.z }, premiere: rec.fois === 1, fort: rec.fois === 1 });
  }
  // Une trouvaille faite en jouant sur un agrès.
  function trouvaille(monde, c, cle) {
    const d = PAR_CLE[cle]; if (!d || !c || !monde.societe) return;
    c.savoirs = c.savoirs || {};
    if (c.savoirs[cle] > .1) { c.savoirs[cle] = clamp(c.savoirs[cle] + .05); return; }
    if (connaissent(monde, cle) > 0 || (monde.decouvertes || []).some((x) => x.cle === cle)) { apprendre(monde, c, cle, .5); return; }
    decouvrir(monde, c, d, true);
  }
  // Pratiquer entretient le savoir, et ceux qui regardent peuvent l'apprendre.
  function pratiquer(monde, c, cle) {
    c.savoirs[cle] = clamp((c.savoirs[cle] || 0) + .05);
    const g = E().alea(monde);
    for (const o of monde.creatures) {
      if (o === c || o._absent || o.dort || (o.savoirs && o.savoirs[cle] > .1) || D(o, c) > 3.5) continue;
      const ami = E().lien(o, c).ami + E().lien(o, c).fam * .5 + (o.parent === c.id ? .6 : 0);
      if (g.suivant() < .1 * (.4 + ami) * (o.stade === 'juvenile' ? 1.5 : 1)) apprendre(monde, o, cle, .35, c);
    }
  }
  function apprendre(monde, c, cle, force, maitre) {
    if (!PAR_CLE[cle] || !c) return false;
    c.savoirs = c.savoirs || {};
    const avant = c.savoirs[cle] || 0;
    c.savoirs[cle] = clamp(Math.max(avant, force) + (avant > .1 ? .1 : 0));
    if (avant <= .1 && c.savoirs[cle] > .1) {
      E().souvenir(c, 'appris', cle, .8, monde);
      if (maitre && maitre.id) E().renforcer(c, maitre, 'resp', .03, 0);
      const S = monde.societe; if (S) S.stats.apprentissages = (S.stats.apprentissages || 0) + 1;
      return true;
    }
    return false;
  }

  // ---------- jeux sur les agrès ----------
  function jouerAgres(monde, decor, c, ag, t, dt) {
    const fam = familleAgres(ag);
    const S = monde.societe;
    const o = S.agres[ag.id] || (S.agres[ag.id] = { occupants: [], force: 0, phase: 0 });
    ag.etat = o;
    const an = (ag.ancres || []).map(MV().P3);
    const a0 = an[0] || MV().P3(ag.pos) || { x: c.x, y: c.y, z: c.z };
    const a1 = an[1] || { x: a0.x + 1.2, y: a0.y, z: a0.z };
    const f = {};
    let fini = false;
    const sait = (k) => c.savoirs && c.savoirs[k] > .1;
    switch (fam) {
      case 'balance': {
        const amp = Math.min(1, t * .25);
        const s = Math.sin(t * 2.4);
        MV().tenir(c, { x: a0.x + s * .7 * amp, y: a0.y - .9 + (1 - Math.cos(s * .9)) * .5, z: a0.z });
        o.force = amp; o.phase = s; f.goutte = .4; fini = t > 9; break;
      }
      case 'glisse': {
        const haut = a0.y >= a1.y ? a0 : a1, bas = haut === a0 ? a1 : a0;
        const cyc = t % 5;
        if (cyc < .1 && !c._glisse) { c._glisse = true; MV().tenir(c, haut); }
        if (cyc > 1.2) { const u = Math.min(1, (cyc - 1.2) / (sait('luge') ? 1 : 1.8)); MV().tenir(c, { x: haut.x + (bas.x - haut.x) * u, y: haut.y + (bas.y - haut.y) * u * u, z: haut.z + (bas.z - haut.z) * u }); f.galette = .7; c._glisse = false; }
        o.force = .6; fini = t > 10; break;
      }
      case 'bascule': {
        const s = Math.sin(t * 3);
        o.phase = s; o.force = 1;
        if (Math.floor(t / 1.05) !== c._rb) { c._rb = Math.floor(t / 1.05); MV().sauter(c, sait('rebond-haut') ? .55 : .3); }
        f.boule = .5; fini = t > 7; break;
      }
      case 'guet': f.colonne = .9; fini = t > 8; break;
      case 'rebond': {
        MV().tenir(c, a0);
        if (!MV().enVol(c) && Math.floor(t / 1.1) !== c._rb) { c._rb = Math.floor(t / 1.1); o.phase = 1; MV().arreter(c); MV().sauter(c, sait('rebond-haut') ? 1.3 : .7); }
        o.phase *= .9; f.etoile = .4; fini = t > 8; break;
      }
      case 'tourne': {
        MV().tenir(c, a0, c.lacet + dt * 6); o.phase += dt * 3; o.force = 1; f.tortillon = .6; fini = t > 6; break;
      }
      case 'pousse': {
        const ang = t * .8; MV().tenir(c, { x: a0.x + Math.cos(ang) * .9, y: a0.y, z: a0.z + Math.sin(ang) * .6 }, -ang);
        o.phase = ang; o.force = 1; f.goutte = .3; fini = t > 8;
        if (sait('fumee') && Math.floor(t / 2.5) !== c._rb) { c._rb = Math.floor(t / 2.5); if (RF.emit) RF.emit('agres', { acteurs: [c.id], agres: ag.id, effet: 'fumee', lieu: a0 }); }
        break;
      }
      case 'franchir': {
        if (!c._saut || t - c._saut > 2.2) { c._saut = t; const vers = (c._cote = !c._cote) ? a1 : a0; MV().arreter(c); MV().sauter(c, .9, vers); }
        f.arche = sait('pont-arche') ? .5 : 0; f.etoile = .3; fini = t > 8; break;
      }
      case 'tunnel': {
        const u = (t % 4) / 4; MV().tenir(c, { x: a0.x + (a1.x - a0.x) * u, y: a0.y + (a1.y - a0.y) * u, z: a0.z + (a1.z - a0.z) * u }); f.goutte = .8; fini = t > 8; break;
      }
      case 'escalade': {
        const top = an.length > 1 ? an.reduce((m, p) => (p.y > m.y ? p : m), an[0]) : { x: a0.x, y: a0.y + .6, z: a0.z };
        const u = Math.min(1, t / 3); MV().tenir(c, { x: a0.x + (top.x - a0.x) * u, y: a0.y + (top.y - a0.y) * u, z: a0.z + (top.z - a0.z) * u });
        f.pseudopode = .5; if (t > 5) { f.colonne = .8; } fini = t > 7; break;
      }
      case 'plonge': {
        if (Math.floor(t / 2) !== c._rb) { c._rb = Math.floor(t / 2); MV().sauter(c, .8, { x: a0.x + (E().alea(monde).suivant() - .5) * .4, z: a0.z }); }
        f.galette = MV().enVol(c) ? 0 : .7; fini = t > 7; break;
      }
      case 'sautille': {
        const i = Math.floor(t / 1.2) % Math.max(1, an.length);
        if (Math.floor(t / 1.2) !== c._rb) { c._rb = Math.floor(t / 1.2); MV().arreter(c); MV().sauter(c, .3, an[i] || a0); }
        fini = t > 8; break;
      }
      case 'chante': {
        MV().tenir(c, a0); f.tortillon = .5; f.boule = .3;
        if (sait('pierre-chante') && Math.floor(t / 2) !== c._rb) { c._rb = Math.floor(t / 2); if (RF.emit) RF.emit('agres', { acteurs: [c.id], agres: ag.id, effet: 'chant', lieu: a0 }); son('evenement', 'pierre-chante', a0.x, a0.z); }
        fini = t > 7; break;
      }
      default: {
        if (!MV().enVol(c) && Math.floor(t / 1.3) !== c._rb) { c._rb = Math.floor(t / 1.3); MV().sauter(c, .3); }
        f.etoile = .3; fini = t > 6;
      }
    }
    // champs d'état lus par l'agrès (angle, ecrase, x/z/rx/rz/souffle pour la balle, phase, force)
    if (fam === 'balance') { o.angle = o.phase * .5 * o.force; o.angleX = 0; }
    else if (fam === 'bascule') { o.angle = o.phase * .25; o.inclinaison = o.phase; }
    else if (fam === 'tourne') { o.angle = o.phase; o.force = 1; }
    else if (fam === 'glisse') o.glisse = c._glisse ? 0 : Math.min(1, ((t % 5) - 1.2) / 1.8);
    else if (fam === 'chante') { const k = sait('pierre-chante') ? .5 + .5 * Math.sin(t * 3) : .2; o.chant = k; o.souffle = k; o.force = k; }
    else if (fam === 'rebond' || fam === 'plonge') o.ecrase = MV().enVol(c) ? Math.max(0, (o.ecrase || 0) - dt * 3) : Math.min(1, (o.ecrase || 0) + dt * 6) * (t % 1.1 < .25 ? 1 : .4);
    else if (fam === 'pousse') { const ang = o.phase; o.x = a0.x + Math.cos(ang) * .35; o.z = a0.z + Math.sin(ang) * .25; o.rx = ang * 2; o.rz = ang; o.souffle = sait('fumee') ? (t % 2.5) / 2.5 : 0; }
    try { if (typeof ag.animer === 'function') ag.animer(monde.temps.t, o); } catch (e) { /* agrès sans animation */ }
    c._formeP = f;
    if (fini) { c._formeP = null; MV().arreter(c); if (fam === 'tourne' && an[1]) MV().sauter(c, .8, an[1]); /* du nénuphar à la berge */ o.force = 0; o.ecrase = 0; o.souffle = 0; o.chant = 0; o.glisse = 0; o.inclinaison = 0; o.angle = fam === 'balance' ? null : 0; try { if (typeof ag.animer === 'function') ag.animer(monde.temps.t, o); } catch (e) { /* rien */ } }
    return fini;
  }

  function son(f, ...args) { try { if (RF.son && typeof RF.son[f] === 'function' && !RF.son._bouchon && !(RF.monde && RF.monde._muet)) RF.son[f](...args); } catch (e) { /* son absent */ } }

  // ---------- pas : oubli, transmission entre amis, savoirs perdus ----------
  function pas(dt, monde, decor) {
    if (!monde || !monde.societe) return;
    const S = monde.societe;
    S._culT = (S._culT || 0) + dt;
    if (S._culT < 3) return;
    const pasJ = S._culT / (RF.JOUR_SECONDES || 90); S._culT = 0;
    const g = E().alea(monde);
    for (const c of monde.creatures) {
      if (c._absent) continue;
      if (c.savoirs) for (const k in c.savoirs) { c.savoirs[k] -= pasJ * .015; if (c.savoirs[k] < .08) delete c.savoirs[k]; }
      // les juvéniles recopient parfois la version d'un rite de leur meilleur copain de jeu (même d'un voyou)
      if (c.stade === 'juvenile' && c.relations && g.suivant() < pasJ * .6) {
        let best = null, bs = .25;
        for (const id in c.relations) { const r = c.relations[id]; if (r.jeu + r.ami > bs) { const o = E().trouver(monde, id); if (o && o.rites) { bs = r.jeu + r.ami; best = o; } } }
        if (best) { const cles = Object.keys(best.rites); if (cles.length) { const k = g.choisir(cles); c.rites = c.rites || {}; c.rites[k] = cloner(best.rites[k]); } }
      }
    }
    for (const d of monde.decouvertes || []) {
      const n = connaissent(monde, d.cle);
      d.connaisseurs = n;
      if (n === 0 && !d.perdue) { d.perdue = true; d.perdueJour = Math.round(monde.temps.jour * 10) / 10; if (RF.societe && RF.societe.noter) RF.societe.noter(monde, 'oubli', [], 'Plus personne au village ne se souvient ' + (/^[aeiouéèêàâîôûy]/i.test(d.texte) ? 'qu\u2019' : 'que ') + d.texte + '.', 1); }
    }
  }

  RF.culture = { trouvaille, nombreDecouvertes: () => DECOUVERTES.length, pas, rite, essayer, apprendre, pratiquer, jouerAgres, familleAgres, decrire, versionDe, muter, attrait: (c, ag) => (familleAgres(ag) === 'rebond' && c.savoirs && c.savoirs['rebond-haut'] ? .5 : 0), attraitVersion: attrait, cleVersion, tradition, connaissent, PROTO, ACTIONS, DECOUVERTES, NOMS_RITES };
})();
