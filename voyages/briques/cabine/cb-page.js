/* cabine · la page : la table dans la salle (on y construit comme au grenier), la cabine, le petit monde à hauteur d'habitant, le train.
   CB.ouvrir() (page seule). Depuis la pièce : CB.entrer() (la cabine), CB.sortir(), CB.etat, CB.surChange(fn), CB.vueManoir(vue, pose). */
(function (R) {
  'use strict';
  const CB = R.CB = R.CB || {}, GR = R.GR, T = R.THREE, PI = Math.PI, d = document;
  const $ = (id) => d.getElementById(id), S = () => (R.JX && R.JX.son) || { note() {}, bruit() {}, eveiller() {} };
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const DESSINS = {
    cabine: '<path d="M11 44V12h26v32z" fill="#7a4327"/><path d="M9 12c4-7 26-7 30 0z" fill="#233a63"/><path d="M14 16h15v25l-4-3-4 3-3-3-4 3z" fill="#a3213f"/><circle cx="24" cy="6" r="3" fill="#ffd27a"/><circle cx="33" cy="27" r="3" fill="#f6e3b4"/><path d="M6 44h36"/>',
    retour: '<path d="M22 12L9 24l13 12v-7c9 0 14 2 18 9 0-13-7-20-18-20z" fill="#f6e3b4"/>',
    train: '<path d="M9 36V14h14v8h12c4 2 5 6 5 14z" fill="#a3213f"/><path d="M12 18h8v8h-8z" fill="#ffe3a8"/><path d="M30 22v-8h6v8" fill="#233a63"/><circle cx="15" cy="38" r="5" fill="#d9a94a"/><circle cx="33" cy="38" r="5" fill="#d9a94a"/><path d="M33 8c0-3 5-3 5 0 4 0 4 5 0 5"/>',
    sifflet: '<path d="M6 24h22v-8h14v10a12 12 0 0 1-23 5H6z" fill="#d9a94a"/><path d="M28 10V4M36 11l4-6M20 11l-4-6"/>',
    fenetre: '<path d="M10 42V18c0-16 28-16 28 0v24z" fill="#8fb6e6"/><path d="M24 7v35M10 26h28"/><path d="M7 43h34"/>',
    arche: '<path d="M6 42V24c0-24 36-24 36 0v18h-9V25c0-12-18-12-18 0v17z" fill="#c2b8ac"/><path d="M19 42l3-14M29 42l-3-14M19 38h10M21 32h6"/><circle cx="24" cy="6" r="2.5" fill="#ffd27a"/>',
    descendre: '<path d="M8 40h10v-8h10v-8h12" /><path d="M34 8v12M29 15l5 6 5-6"/><circle cx="16" cy="12" r="4" fill="#f6e3b4"/><path d="M16 16v10l-5 6M16 26l5 5"/>',
    suite: '<ellipse cx="14" cy="34" rx="5" ry="8" fill="#f6e3b4" transform="rotate(18 14 34)"/><ellipse cx="30" cy="16" rx="5" ry="8" fill="#f6e3b4" transform="rotate(30 30 16)"/><path d="M34 34h9M39 29l5 5-5 5"/>'
  };
  const CSS = `
.cb-b{position:fixed;width:60px;height:60px;border-radius:50%;border:2px solid #d9a94a;background:radial-gradient(circle at 40% 32%,#4a3358,#1d1432 78%);box-shadow:0 3px 10px #0009,inset 0 0 0 3px #0006;display:none;align-items:center;justify-content:center;padding:0;z-index:12;cursor:pointer;min-width:0;min-height:0}
.cb-b svg{width:38px;height:38px;stroke:#2a1620;stroke-width:2.4;fill:none;stroke-linejoin:round;stroke-linecap:round}
.cb-b.vu{display:flex}.cb-b:active{transform:scale(.93)}
.cb-b.clair svg path:not([fill]),.cb-b.clair svg circle:not([fill]){stroke:#f6e3b4}
#cb-cabine{right:max(16px,env(safe-area-inset-right));top:50%;margin-top:-34px;width:68px;height:68px}
#cb-retour{left:max(14px,env(safe-area-inset-left));top:12px}
#cb-suite{right:max(14px,env(safe-area-inset-right));bottom:14px}
#cb-train{left:max(14px,env(safe-area-inset-left));bottom:14px;width:70px;height:70px}
#cb-sifflet{right:max(14px,env(safe-area-inset-right));bottom:14px;width:76px;height:76px}
#cb-fenetre{right:max(14px,env(safe-area-inset-right));bottom:104px}
#cb-descendre{left:max(14px,env(safe-area-inset-left));bottom:14px}
#cb-doigt{position:fixed;inset:0;z-index:10;display:none;touch-action:none}
#cb-doigt svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
#cb-noir{position:fixed;inset:0;z-index:11;pointer-events:none;background:#180d1c;opacity:0;transition:opacity .22s}
.cb-flou{position:fixed;left:0;right:0;z-index:3;pointer-events:none;-webkit-backdrop-filter:blur(1.5px);backdrop-filter:blur(1.5px);display:none}
.cb-flou.h{top:0;height:14%;-webkit-mask-image:linear-gradient(#000 30%,#0000);mask-image:linear-gradient(#000 30%,#0000)}
.cb-flou.b{bottom:0;height:10%;-webkit-mask-image:linear-gradient(#0000,#000 75%);mask-image:linear-gradient(#0000,#000 75%)}
body.cb-maquette .cb-flou{display:block}
#cb-sombre{position:fixed;inset:0;z-index:9;pointer-events:none;background:#0a0610;opacity:0;transition:opacity .5s;overflow:hidden}\n#cb-sombre::before{content:"";position:absolute;inset:-20%;background-image:radial-gradient(#ffd27a88 1px,#0000 2px),radial-gradient(#8fb6e655 1px,#0000 2px),radial-gradient(ellipse at 50% 50%,#3a2230 0,#0000 55%);background-size:97px 71px,53px 89px,100% 100%;animation:cbvite .9s linear infinite}\n@keyframes cbvite{to{transform:scale(1.18)}}
#cb-sombre i{position:absolute;top:18%;width:22vh;height:22vh;margin:-11vh;border-radius:50%;background:radial-gradient(circle,#fff0c0,#ffb050 22%,#ff8a3000 68%);animation:cblampe 1.5s linear infinite}
#cb-sombre i+i{animation-delay:-.75s;top:26%}
@keyframes cblampe{0%{left:50%;transform:scale(.15);opacity:0}25%{opacity:1}100%{left:118%;transform:scale(2.6);opacity:.2}}
#cb-sombre i:nth-child(n+3){animation-name:cblampg}
#cb-sombre i:nth-child(4){animation-delay:-.75s;top:26%}
@keyframes cblampg{0%{left:50%;transform:scale(.15);opacity:0}25%{opacity:1}100%{left:-18%;transform:scale(2.6);opacity:.2}}
#cb-arche{right:max(14px,env(safe-area-inset-right));bottom:180px}body.cb-maquette.gr-outils .cb-flou{display:none}
body.cb-immersion .mn,body.cb-immersion #brosses,body.cb-immersion #caisse,body.cb-immersion #selection,body.cb-immersion #conduite,body.cb-immersion #toast,body.cb-immersion #bulle,body.cb-immersion #onos,body.cb-immersion #visee,body.cb-immersion #cadre{display:none!important}
.cb-passage{position:fixed;inset:0;z-index:30;background:#120a14;transition:opacity .85s;touch-action:none}
.cb-passage canvas{width:100%;height:100%;display:block;touch-action:none}
.cb-passage i{position:absolute;inset:0;background:radial-gradient(circle at 55% 55%,#fff3d2,#ffbf6a 45%,#6a2a3a);opacity:0;pointer-events:none}
.cb-passage.part{opacity:0;pointer-events:none}
#gr-toile{background:#140c1c}
.cb-sable{cursor:pointer}
.cb-pouls{animation:cbp 1.8s ease-in-out infinite;transform-origin:center;transform-box:fill-box}
@keyframes cbp{50%{transform:scale(1.18);opacity:.65}}`;

  let M, Rm, V, mode = 'maquette', vues = [], ici = null, regardA = { lacet: 0, tangage: 0 }, sale = true, passage = null, rail = null, temps = 0, sifflet = 0, ecoute = [];
  const etat = () => ({ mode, ici: ici && ici.id, vues: vues.length, train: rail && rail.id });
  Object.defineProperty(CB, 'etat', { get: etat });
  CB.surChange = (fn) => ecoute.push(fn);
  const dire = () => { d.body.classList.toggle('cb-maquette', mode === 'maquette' && !/q=eco/.test(location.search)); d.body.classList.toggle('cb-immersion', mode !== 'maquette'); boutons(); for (const f of ecoute) f(etat()); };

  function bouton(id, dessin, nom, fn, clair) { const b = d.createElement('button'); b.id = id; b.className = 'cb-b' + (clair ? ' clair' : ''); b.setAttribute('aria-label', nom); b.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true">' + DESSINS[dessin] + '</svg>'; b.addEventListener('click', () => { S().eveiller(); fn(); }); d.body.appendChild(b); return b; }
  const montrer = (id, oui) => $(id).classList.toggle('vu', !!oui);
  function boutons() {
    const trains = Rm && Object.keys(Rm.trains).length;
    montrer('cb-cabine', mode === 'maquette'); montrer('cb-retour', mode === 'petit'); montrer('cb-suite', mode === 'petit'); montrer('cb-train', mode === 'petit' && trains);
    for (const id of ['cb-sifflet', 'cb-fenetre', 'cb-descendre', 'cb-arche']) montrer(id, mode === 'train');
    $('cb-doigt').style.display = mode === 'petit' || mode === 'train' ? 'block' : 'none';
    if (mode !== 'petit') $('cb-ronds').innerHTML = '';
  }

  /* ── la table vue de la salle ── */
  const MAQUETTE = { x: 34, y: 98, z: 8, dist: 352, az: .15, el: .34, champ: 40 };
  CB.maquette = MAQUETTE;
  /* vue du manoir { pos, az, el, champ } + pose de la table { pos (centre du plateau), cap } (mètres) → caméra du grenier, pour poser la table vivante sur l'image de la pièce */
  CB.vueManoir = (vue, pose, largeur = innerWidth, hauteur = innerHeight) => {
    const r = PI / 180, cap = pose.cap * r, dx = (vue.pos[0] - pose.pos[0]) * 100, dy = (vue.pos[1] - pose.pos[1]) * 100, dz = (vue.pos[2] - pose.pos[2]) * 100;
    const e = 1 / ((CB.table && CB.table.echelle) || 1), o = [(dx * Math.cos(cap) + dz * Math.sin(cap)) * e, 76 + dy * e, (-dx * Math.sin(cap) + dz * Math.cos(cap)) * e];
    const az = (vue.az - pose.cap) * r, el = vue.el * r, f = [Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el)], a = largeur / hauteur;
    return { o, r: [o[0] + f[0] * 150, o[1] + f[1] * 150, o[2] + f[2] * 150], champ: 2 * Math.atan(Math.min(Math.tan(vue.champ * r) / a, .6)) / r, near: 5 };
  };
  /* posée sur l'image de la pièce : la caméra est celle de la vue du manoir */
  let fixePiece = null;
  CB.surImage = (vue, pose) => { fixePiece = vue ? CB.vueManoir(vue, pose) : null; if (V && mode === 'maquette') V.camera.fixe = fixePiece; };
  function versMaquette() {
    mode = 'maquette'; ici = null; rail = null; CB.monde.petit = 0;
    V.camera.fixe = fixePiece; V.camera.suivi = null; V.camera.viser(MAQUETTE, 0); CB.monde.saluer(V, null, 0);
    CB.convoi.arreter(Rm); sombre(false); CB.main.courante = null; CB.main.poupees(V, CB.monde.voisins, false); CB.main.affiner(V, null, null); CB.main.vider(V); CB.fumee.montrer(false); CB.monde.eclairer(); sale = true; dire();
  }
  function replacer() { if (!sale) return; sale = false; CB.monde.placer(V, CB.monde.donnees(M, V)); }

  /* ── la cabine : aller et revenir ── */
  function ouvrirPassage(sens, preparer, fini) {
    if (passage) return;
    for (let i = 0; i < 5 && GR.atelier; i++) if (!GR.atelier.retour()) break;
    const env = new Image(); env.src = CB.ENV || 'ciel-salle.webp';
    const go = () => {
      passage = CB.passage(d.body, { sens, env: env.naturalWidth ? env : null,
        preparer: () => { V.vide = false; try { preparer(); } catch (e) { console.error(e); } setTimeout(() => { if (passage) V.vide = true; }, 250); },
        fini: () => { V.vide = false; V.perdreTout(); const p = passage; passage = null; fini(); setTimeout(() => p.fermer(), 120); } });
      CB.courant = passage; setTimeout(() => { if (passage) V.vide = true; }, 30);
    };
    env.onload = go; env.onerror = go;
  }
  CB.entrer = () => {
    if (mode !== 'maquette' || passage) return; S().eveiller();
    ouvrirPassage(1, () => preparerPetit(), () => { if (mode !== 'petit') preparerPetit(); aller(vues[0], true); });
  };
  CB.sortir = () => { if (mode === 'maquette' || passage) return; let pret = false; ouvrirPassage(-1, () => { pret = true; versMaquette(); }, () => { if (!pret || mode !== 'maquette') versMaquette(); }); };

  /* ── le petit monde ── */
  function preparerPetit() {
    mode = 'petit'; CB.monde.petit = 1; sale = true; replacer();
    const D = CB.monde.donnees(M, V); D.porte = CB.monde.porte; D.tunnel = CB.monde.tunnel;
    /* la bretelle compte comme une voie : on ne se tient pas dessus */
    const br = CB.convoi.bretelle; if (br) D.voies.push({ pts: br.pts });
    vues = CB.vues(D); CB.D = D; CB.liste = vues;
    CB.main.semer(V, D, vues, CB.monde.libre);
    for (const v of vues) if (v.id.startsWith('fenetre')) CB.main.fenetre(V, v, innerWidth / innerHeight);
    CB.main.poupees(V, CB.monde.voisins, true); CB.monde.eclairer(); dire(); aller(vues[0], true);
  }
  const direction = (v) => { const dx = v.regard[0] - v.oeil[0], dy = v.regard[1] - v.oeil[1], dz = v.regard[2] - v.oeil[2]; return { a: Math.atan2(dx, dz), e: Math.atan2(dy, Math.hypot(dx, dz)) }; };
  function poserOeil() {
    const b = direction(ici), a = b.a + regardA.lacet, e = borne(b.e + regardA.tangage, -.6, .95), o = ici.oeil;
    V.camera.fixe = { o, r: [o[0] + Math.sin(a) * Math.cos(e) * 30, o[1] + Math.sin(e) * 30, o[2] + Math.cos(a) * Math.cos(e) * 30], champ: ici.champ, near: ici.id === 'rails' ? .08 : .25 };
  }
  function aller(v, tout) {
    if (!v) return;
    const faire = () => { CB.convoi.arreter(Rm); ici = v; CB.main.courante = v.id; regardA = { lacet: 0, tangage: 0 }; poserOeil(); CB.main.train = premier(); CB.main.affiner(V, CB.D, v, false); CB.monde.lampes(v); V.ombresSales = true; V.perdreTout(); scene(v); caches = occlusions(); $('cb-noir').style.opacity = '0'; dire(); };
    if (tout) faire(); else { $('cb-noir').style.opacity = '.85'; S().bruit({ f: 900, f2: 2400, q: 1, d: .3, v: .05 }); setTimeout(faire, 230); }
  }
  /* ce que le train fait pour certaines vues */
  const premier = () => Object.keys(Rm.trains).find((k) => Rm.trains[k].vehicules.length && !Rm.trains[k].pleine);
  function scene(v) {
    const id = premier(); if (!id) return;
    const n = Rm.trains[id].vehicules.length;
    if (v.id === 'rails') {
      /* le train arrive, passe au-dessus de nous, repart */
      let m = null, dm = 1e9; for (const q of CB.D.voies) q.pts.forEach((p, i) => { const d = Math.hypot(p[0] - v.oeil[0], p[2] - v.oeil[2]); if (d < dm) { dm = d; m = { q, i }; } });
      if (!m || dm > 3) return;
      const p = m.q.pts, dx = v.regard[0] - v.oeil[0], dz = v.regard[2] - v.oeil[2], s = (p[Math.min(p.length - 1, m.i + 1)][0] - p[Math.max(0, m.i - 1)][0]) * dx + (p[Math.min(p.length - 1, m.i + 1)][2] - p[Math.max(0, m.i - 1)][2]) * dz > 0 ? -1 : 1;
      const prendre = (sens) => { const L = []; let l = 0, i = m.i; while (l < 110 && i + sens >= 0 && i + sens < p.length) { const a = p[i], b = p[i += sens]; l += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); L.push(b); } return L; };
      const avant = prendre(-s).reverse(), ch = CB.convoi.chemin([...avant, p[m.i], ...prendre(s)]), ici_ = CB.convoi.chemin([...avant, p[m.i]]).L;
      /* il approche, s'arrête une seconde à nous toiser, puis nous passe dessus lentement */
      CB.convoi.lancer(Rm, { id, oeil: v.oeil, garde: 45, chemin: ch, ech: 15.5, boucle: true, phases: [{ de: Math.max(4, ici_ - 48), a: Math.max(5, ici_ - 20), v: 17, apres: () => S().bruit({ f: 3000, f2: 900, q: 1, d: 1.2, v: .06 }) }, { attendre: 1.8 }, { de: Math.max(5, ici_ - 20), a: ici_ + n * 15.5 + 30, v: 11 }, { attendre: 1.5 }], cache: (u) => u < -2 || u > ch.L });
    } else if (v.id === 'tunnel') {
      /* il sort de la malle, siffle, et rentre */
      const b = CB.convoi.bretelle, ch = CB.convoi.chemin(b.chemin.pts.slice().reverse()), bouche = ch.L - b.bouche, x = CB.monde.tunnel.x - 3;
      CB.convoi.lancer(Rm, { id, oeil: v.oeil, garde: 34, chemin: ch, ech: 15.5, boucle: true, cache: (u, p) => p[0] < x, phases: [{ de: bouche - 6, a: bouche + 15, v: 13, apres: () => echo() }, { attendre: 3 }, { de: bouche + 15, a: bouche - 6, v: 10 }, { attendre: 3.5 }] });
    }
  }
  const echo = () => { for (const [r, v] of [[0, .06], [.55, .03], [1.05, .015]]) for (const f of [622, 784]) S().note({ f, f2: f * .98, d: .6, v, retard: r, forme: 'triangle', attaque: .05 }); };
  const sombre = (oui) => { $('cb-sombre').style.opacity = oui ? '1' : '0'; };
  /* monté à bord : la malle. On y entre pour de vrai, des lanternes défilent dans le noir, et l'on ressort à reculons. */
  function arche() {
    if (!rail || CB.convoi.actif) return;
    const b = CB.convoi.bretelle, t = Rm.trains[rail.id], rang = Math.min(1, t.vehicules.length - 1), place = rail.mode;
    const entree = b.bouche + rang * 15.5 - 3, depart = Math.max(rang * 15.5 + 2, b.jonction - 22);
    $('cb-noir').style.opacity = '.9';
    setTimeout(() => {
      if (!rail) return;
      if (place !== 'voiture') voir('voiture');
      CB.convoi.lancer(Rm, { id: rail.id, chemin: b.chemin, ech: 15.5, cache: (u, p) => p[0] < CB.monde.tunnel.x - 3, fini: () => sombre(false), phases: [
        { de: depart, a: entree, v: 20, apres: () => { sombre(true); echo(); for (let i = 0; i < 18; i++) S().bruit({ f: 380, f2: 200, q: 1.5, d: .14, v: .07, retard: i * .27 }); } },
        { attendre: 4.6, apres: () => sombre(false) }, { de: entree, a: depart, v: 20 }] });
      image.oeil = null; $('cb-noir').style.opacity = '0';
    }, 230);
  }
  CB.arche = arche;
  CB.aller = (id) => aller(vues.find((v) => v.id === id), true);
  /* quels ronds sont cachés derrière une colline ou une maison */
  let caches = new Set();
  function occlusions() {
    const s = new Set(); if (!ici) return s;
    for (const v of vues) { if (v === ici) continue; const o = ici.oeil, p = [v.pied[0], v.pied[1] + 1, v.pied[2]], dv = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], l = Math.hypot(...dv), u = dv.map((x) => x / l);
      let cache = CB.D.objets.some((q) => CB.juger_boite(o, u, q.boite, -.4) < l - 2);
      for (let t = 1; !cache && t < l - 2; t += 2) { const x = o[0] + u[0] * t, z = o[2] + u[2] * t, t_ = CB.D.table; if (x > t_.x0 && x < t_.x1 && z > t_.z0 && z < t_.z1 && o[1] + u[1] * t < CB.D.sol(x, z) - .2) cache = true; }
      if (cache) s.add(v.id); }
    return s;
  }
  const boiteEcran = (pts) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { const q = V.projeter(...p); if (!q) return null; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } return { x0, x1, y0, y1 }; };
  const porteEcran = () => { const p = CB.monde.porte; return p && boiteEcran([[p.x - 1, p.y, p.z - 3.5], [p.x - 1, p.y, p.z + 3.5], [p.x - 1, p.y + 10, p.z - 3.5], [p.x - 1, p.y + 10, p.z + 3.5]]); };
  const flecheEcran = () => { const f = CB.monde.fleche; return f && boiteEcran([[f.x - 3, f.y + 3, f.z], [f.x + 3, f.y + 3, f.z], [f.x - 3, f.y + 7, f.z], [f.x + 3, f.y + 7, f.z]]); };
  let ronds = [];
  function dessinerRonds() {
    const L = innerWidth, H = innerHeight, C = [];
    for (const v of vues) { if (v === ici) continue; const p = [v.pied[0], v.pied[1] + .25, v.pied[2]], dist = Math.hypot(p[0] - ici.oeil[0], p[2] - ici.oeil[2]); if (dist < 5) continue; const q = V.projeter(...p); if (!q || q.x < 20 || q.x > L - 20 || q.y < 30 || q.y > H - 16) continue; C.push({ v, x: q.x, y: q.y, r: borne(850 / (dist + 8), 15, 44), c: caches.has(v.id) }); }
    C.sort((a, b) => a.c - b.c || b.r - a.r);
    ronds = []; for (const c of C) if (ronds.every((o) => Math.hypot(o.x - c.x, (o.y - c.y) * 1.8) > Math.max(30, o.r + c.r * .6))) ronds.push(c);
    let h = ronds.map((c) => `<g class="cb-sable" opacity="${c.c ? .38 : .92}"><ellipse cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" rx="${c.r.toFixed(1)}" ry="${(c.r * .42).toFixed(1)}" fill="url(#cb-sab)" stroke="#ffe7b0" stroke-width="2" stroke-dasharray="3 5" stroke-linecap="round"/><ellipse cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" rx="${(c.r * .45).toFixed(1)}" ry="${(c.r * .18).toFixed(1)}" fill="#ffe2a0" opacity=".55"/></g>`).join('');
    const p = porteEcran(); if (p && ici && Math.hypot(CB.monde.porte.x - ici.oeil[0], CB.monde.porte.z - ici.oeil[2]) < 45) { const x = (p.x0 + p.x1) / 2, y = (p.y0 + p.y1) / 2; h += `<ellipse class="cb-pouls" cx="${x}" cy="${y}" rx="${Math.max(30, (p.x1 - p.x0) * .62)}" ry="${Math.max(36, (p.y1 - p.y0) * .6)}" fill="none" stroke="#ffd98a" stroke-width="2.5" stroke-dasharray="2 9" stroke-linecap="round"/>`; }
    const g = $('cb-ronds'); if (g._h !== h) g.innerHTML = g._h = h; else if (!g.firstChild && h) g.innerHTML = h;
  }
  function toucher(x, y) {
    if (mode === 'train') { siffler(); return; }
    const dans = (b, m) => b && x > b.x0 - m && x < b.x1 + m && y > b.y0 - m && y < b.y1 + m, pr = (p) => Math.hypot(p.x - ici.oeil[0], p.z - ici.oeil[2]);
    if (CB.monde.porte && pr(CB.monde.porte) < 45 && dans(porteEcran(), 24)) return CB.sortir();
    const tu = CB.monde.tunnel; if (tu && ici.id !== 'tunnel' && pr(tu) < 60 && dans(boiteEcran([[tu.x, tu.y, tu.z - 9], [tu.x, tu.y, tu.z + 9], [tu.x, tu.y + 15, tu.z]]), 12)) return aller(vues.find((v) => v.id === 'tunnel'));
    /* un train sous le doigt : on monte */
    for (const id in Rm.trains) for (const v of Rm.trains[id].vehicules) { const q = V.projeter(v.x, v.y + 3, v.z); if (q && Math.hypot(q.x - x, q.y - y) < borne(700 / (Math.hypot(v.x - ici.oeil[0], v.z - ici.oeil[2]) + 4), 30, 130)) return monter(id); }
    let m = null, dm = 1e9; for (const c of ronds) { const k = Math.hypot(c.x - x, (c.y - y) * 1.5); if (k < c.r + 22 && k < dm) { dm = k; m = c; } }
    if (m) return aller(m.v);
    if (dans(flecheEcran(), 16)) return aller(vues.find((v) => v.id === 'porte'));
    /* un habitant : il salue */
    const t = V.toucher(x, y); if (t) { CB.monde.saluer(V, t, 14); setTimeout(() => CB.monde.saluer(V, null, 0), 1600); S().note({ f: 1200, f2: 1700, d: .15, v: .05 }); }
  }

  /* ── le train ── */
  function monter(id) {
    if (!id) { let dm = 1e9; for (const k in Rm.trains) { const v = Rm.trains[k].vehicules[0]; const q = Math.hypot(v.x - ici.oeil[0], v.z - ici.oeil[2]) + (Rm.trains[k].pleine ? 1e4 : 0); if (q < dm) { dm = q; id = k; } } }
    if (!id) return;
    $('cb-noir').style.opacity = '.85';
    setTimeout(() => { CB.convoi.arreter(Rm); CB.main.courante = null; CB.main.affiner(V, CB.D, null, true); CB.monde.lampes(null); rail = { id, mode: 'voiture', revenir: ici }; mode = 'train'; regardA = { lacet: 0, tangage: 0 }; voir('voiture'); $('cb-noir').style.opacity = '0'; dire(); siffler(); }, 230);
  }
  CB.monter = monter;
  /* trois places : sur le toit de la première voiture (la nôtre), à la fenêtre, auprès du mécanicien */
  function voir(m) { rail.mode = m; if (m === 'voiture') { V.camera.suivi = null; image.oeil = null; surLeToit(0); } else { V.camera.fixe = null; V.camera.suivre(rail.id, m); } }
  const vq = new T.Quaternion(), va = new T.Vector3(), vu = new T.Vector3(), vc = new T.Vector3();
  function surLeToit(dt) {
    const t = Rm.trains[rail.id]; if (!t) return; const w = t.vehicules[Math.min(1, t.vehicules.length - 1)], s = t.v < -.5 ? -1 : 1, q = w.q || [0, 0, 0, 1];
    vq.set(q[0], q[1], q[2], q[3]); va.set(s, 0, 0).applyQuaternion(vq); vu.set(0, 1, 0).applyQuaternion(vq);
    vc.set(w.x, w.y, w.z).addScaledVector(vu, 11.5).addScaledVector(va, -5);
    const k = image.oeil ? 1 - Math.exp(-dt / .07) : 1; image.oeil = image.oeil || vc.clone(); image.oeil.lerp(vc, k);
    if (CB.D) { const t_ = CB.D.table, o_ = image.oeil; if (o_.x > t_.x0 && o_.x < t_.x1 && o_.z > t_.z0 && o_.z < t_.z1) o_.y = Math.max(o_.y, CB.D.sol(o_.x, o_.z) + 3); }
    const a = Math.atan2(va.x, va.z) + regardA.lacet, e = borne(Math.asin(borne(va.y, -1, 1)) - .17 + regardA.tangage, -.8, .7), o = image.oeil.toArray();
    V.camera.fixe = { o, r: [o[0] + Math.sin(a) * Math.cos(e) * 40, o[1] + Math.sin(e) * 40, o[2] + Math.cos(a) * Math.cos(e) * 40], champ: 58, near: .25 };
  }
  function descendre() { CB.convoi.arreter(Rm); sombre(false); $('cb-noir').style.opacity = '.85'; setTimeout(() => { const v = rail && rail.revenir; rail = null; mode = 'petit'; V.camera.suivi = null; CB.monde.saluer(V, null, 0); aller(v || vues[0], true); }, 230); }
  function siffler() {
    if (!rail || sifflet > 0) return; sifflet = 2.6; Rm.conduire(rail.id, { sifflet: true }); setTimeout(() => Rm.conduire(rail.id, { sifflet: false }), 900);
    for (const [f, r, du] of [[622, 0, .3], [784, 0, .3], [622, .36, .8], [784, .36, .8], [932, .36, .8]]) S().note({ f, f2: f * .985, d: du, v: .07, retard: r, forme: 'triangle', attaque: .04 });
    S().bruit({ f: 2600, q: 2, d: 1.1, v: .04, attaque: .1 });
  }
  CB.siffler = siffler;

  /* ── chaque image ── */
  let tSalut = 0, dist = 0, avantP = null;
  function image(dt) {
    temps += dt; sifflet = Math.max(0, sifflet - dt);
    CB.main.image(V, CB.D, CB.monde.voisins, mode === 'petit' ? ici : null, temps, V.camera.oeil);
    CB.fumee.image(V, Rm, dt, mode !== 'maquette');
    if (mode === 'maquette') {
      if (sale && temps - (image.t || 0) > 1.5) { image.t = temps; replacer(); }
      const b = V.camera.but; b.x = borne(b.x, -160, 200); b.z = borne(b.z, -95, 95); b.y = borne(b.y, 66, 125); b.dist = borne(b.dist, 45, 440); b.el = borne(b.el, .1, 1.35); b.az = borne(b.az, -1.5, 1.5); return;
    }
    if (mode === 'petit' && ici) dessinerRonds();
    if (mode === 'train' && rail && rail.mode === 'voiture') surLeToit(dt);
    const id = rail ? rail.id : Object.keys(Rm.trains)[0], t = id && Rm.trains[id];
    if (t && t.vehicules[0]) {
      const v = t.vehicules[0], o = V.camera.oeil, dd = Math.hypot(v.x - o.x, v.y - o.y, v.z - o.z);
      if (avantP && avantP.id === id) dist += Math.hypot(v.x - avantP.x, v.z - avantP.z); avantP = { id, x: v.x, z: v.z };
      if (dist > 6) { dist = 0; const vol = rail ? .09 : borne(1 - dd / 70, 0, 1) * .14; if (vol > .008) { S().bruit({ f: 520, f2: 260, q: 1.2, d: .13, v: vol }); S().bruit({ f: 2800, q: 9, d: .03, v: vol * .35, retard: .08 }); } }
      if ((tSalut += dt) > .3) { tSalut = 0; CB.monde.saluer(V, rail || dd < 40 ? v : null, sifflet > 0 && rail ? 55 : 24); }
    }
  }

  /* ── ouvrir ── */
  CB.ouvrir = () => {
    /* ?fond=image : fond transparent, la pièce est l'image du manoir placée derrière la page */
    if (/fond=image/.test(location.search)) { GR.optRendu = { alpha: true, garde: false }; d.head.appendChild(Object.assign(d.createElement('style'), { textContent: 'html,body,#gr-toile{background:transparent!important}.cb-flou{display:none!important}' })); }
    d.head.appendChild(Object.assign(d.createElement('style'), { textContent: CSS }));
    for (const c of ['cb-flou h', 'cb-flou b']) d.body.appendChild(Object.assign(d.createElement('div'), { className: c }));
    d.body.insertAdjacentHTML('beforeend', '<div id="cb-sombre"><i></i><i></i><i></i><i></i></div>');
    const noir = d.createElement('div'); noir.id = 'cb-noir'; const doigt = d.createElement('div'); doigt.id = 'cb-doigt';
    doigt.innerHTML = '<svg><defs><radialGradient id="cb-sab"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".5"/><stop offset=".75" stop-color="#d9a05a" stop-opacity=".35"/><stop offset="1" stop-color="#b9823a" stop-opacity=".1"/></radialGradient></defs><g id="cb-ronds"></g></svg>'; d.body.append(doigt, noir);
    bouton('cb-cabine', 'cabine', 'La cabine au rideau', () => CB.entrer());
    bouton('cb-retour', 'retour', 'Reculer d’un pas', () => { const v = vues.find((q) => q.id === (ici && ici.id === 'porte' ? 'gare' : 'porte')) || vues[0]; aller(v); }, true);
    bouton('cb-suite', 'suite', 'Marcher plus loin', () => aller(vues[(vues.indexOf(ici) + 1) % vues.length]), true);
    bouton('cb-train', 'train', 'Monter dans le train', () => monter(null));
    bouton('cb-sifflet', 'sifflet', 'Siffler', siffler);
    bouton('cb-fenetre', 'fenetre', 'À la fenêtre', () => { if (!rail) return; voir({ voiture: 'fenetre', fenetre: 'cabine', cabine: 'voiture' }[rail.mode]); }, true);
    bouton('cb-arche', 'arche', 'Par la malle', arche, true);
    bouton('cb-descendre', 'descendre', 'Descendre du train', descendre, true);
    let p = null;
    doigt.addEventListener('pointerdown', (e) => { S().eveiller(); try { doigt.setPointerCapture(e.pointerId); } catch (x) { /* */ } p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, bouge: 0 }; });
    doigt.addEventListener('pointermove', (e) => { if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.bouge = Math.max(p.bouge, Math.hypot(e.clientX - p.x0, e.clientY - p.y0)); if (p.bouge < 10) return;
      if (mode === 'train') { if (rail.mode !== 'voiture') return V.camera.tourner(dx, dy); regardA.lacet += dx * .0045; regardA.tangage = borne(regardA.tangage + dy * .004, -.5, .6); } else if (ici) { regardA.lacet += dx * .0045; const b = direction(ici); regardA.tangage = borne(regardA.tangage + dy * .004, -.6 - b.e, .95 - b.e); poserOeil(); } });
    doigt.addEventListener('pointerup', (e) => { if (p && p.bouge < 12) toucher(e.clientX, e.clientY); else if (p && mode === 'petit') caches = occlusions(); p = null; });
    doigt.addEventListener('pointercancel', () => { p = null; });
    GR.page.ouvrir();
    const attendre = () => { if (!GR.page.ouvert) return setTimeout(attendre, 120); brancher(); };
    attendre();
  };
  function brancher() {
    ({ M, R: Rm, V } = GR.page); CB.main.M = M; CB.M = M; CB.V = V; CB.R = Rm;
    CB.monde.effacer();
    /* les anciennes bouffées du grenier, invisibles depuis gr-effets, coûtaient encore leurs triangles */
    for (const k of [...V.mobile.ex.keys()]) if (/^bouffee\d/.test(k)) V.mobile.oter(k);
    /* dans la salle il n'y a que la table : les autres lieux du grenier ramènent à elle */
    V.camera.vue = (n, s) => V.camera.viser(MAQUETTE, s == null ? 1.2 : s);
    V.chaqueImage.push(image);
    /* le convoi passe avant que le rendu ne pose les trains */
    let avant = performance.now(); V.chaqueImage.unshift(() => { const t = performance.now(), dt = Math.min(.1, (t - avant) / 1000); avant = t; CB.convoi.image(Rm, dt); });
    M.ecouter(() => { sale = true; });
    const toile = $('gr-toile'); let p = null;
    const surCabine = (e) => {
      const po = CB.monde.porte; if (!po) return false; const r = V.rayon(e.clientX, e.clientY), x1 = M.supports.table.x + Math.max(M.supports.table.l, CB.table.l) / 2;
      return CB.juger_boite(r.o.toArray(), r.d.toArray(), { min: [x1 + 1, 0, po.z - 33], max: [x1 + 62, 222, po.z + 33] }, 0) < 1e8;
    };
    toile.addEventListener('pointerdown', (e) => { p = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; }, true);
    toile.addEventListener('pointerup', (e) => { if (mode === 'maquette' && p && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 10 && (!GR.atelier || !GR.atelier.occupe()) && surCabine(e)) setTimeout(CB.entrer, 0); p = null; }, true);
    if (R.SOCLE && R.SOCLE.retour) R.SOCLE.retour.ajouter(() => { if (mode === 'train') { descendre(); return true; } if (mode === 'petit') { CB.sortir(); return true; } return false; });
    sale = true; replacer(); versMaquette();
    if (/arrivee=cabine/.test(location.search)) CB.entrer();
    CB.pret = true;
  }
})(typeof window !== 'undefined' ? window : globalThis);
