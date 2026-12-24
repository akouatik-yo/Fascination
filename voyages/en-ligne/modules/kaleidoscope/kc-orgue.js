/* La Cathédrale de poche · le grand orgue de lumière : un anneau et trois tirettes dans une console de bois sombre.
   L'anneau tourne le tube ; chaque douzième de tour sonne une note et chaque sixième change l'accord. Les tirettes :
   Perles (les chocs deviennent célesta), Vitraux (quatre voix tenues qui s'ouvrent une à une), Bain (tuyaux graves qui
   respirent avec la marbrure). Dans la lanterne, chacune ouvre aussi son faisceau (voir kc-nuit.js).
   « Suspendre » immobilise les éclats et garde l'accord ; « Faire nuit » referme tout et laisse mourir l'écho.
   Pose KC.orgue. Contrat : CONTRAT.md §8. */
(function () {
  'use strict';
  const KC = window.KC;
  const d = document;
  const TAU = Math.PI * 2;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const ACCORDS = [[50, 57, 62, 66], [47, 54, 62, 66], [43, 55, 59, 62], [45, 57, 61, 64], [52, 55, 59, 64], [43, 50, 57, 62]];
  const PHRASE = [74, 76, 78, 81, 83, 81, 86, 78, 76, 81, 74, 71];
  const NOMS = ['Perles', 'Vitraux', 'Bain'];

  const val = [0.7, 0, 0];
  let ouvert = false, suspendu = false, console_ = null, anneau = null, boutons = {}, tirettes = [];
  let sons = null, cran = null, dernierChoc = 0, branche = false;

  function creerSons() {
    const son = KC.son, ctx = son && son.contexte;
    if (!ctx || sons) return;
    const sortie = ctx.createGain(); sortie.gain.value = 1; sortie.connect(son.entree);
    const nef = ctx.createGain(); nef.gain.value = 0.8; sortie.connect(nef); nef.connect(son.reverb);
    const voix = [0, 1, 2, 3].map((i) => {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(sortie);
      const osc = [[1, 1, -3], [2, 0.32, 4], [3, 0.12, 0]].map(([mul, vol, det]) => {
        const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = hz(ACCORDS[0][i]) * mul; o.detune.value = det; a.gain.value = vol; o.connect(a); a.connect(g); o.start();
        return { o, mul };
      });
      return { g, osc };
    });
    const grave = ctx.createGain(); grave.gain.value = 0;
    const filtre = ctx.createBiquadFilter(); filtre.type = 'lowpass'; filtre.frequency.value = 220; filtre.Q.value = 2;
    filtre.connect(grave); grave.connect(sortie);
    const tuyaux = [[1, -5], [1, 6], [0.5, 0]].map(([mul, det]) => { const o = ctx.createOscillator(); o.type = mul < 1 ? 'sine' : 'sawtooth'; o.frequency.value = hz(38) * mul; o.detune.value = det; o.connect(filtre); o.start(); return { o, mul }; });
    sons = { sortie, voix, grave, filtre, tuyaux };
  }
  const secteur = (a, n) => ((Math.floor(((a % TAU) + TAU) % TAU / (TAU / n)) % n) + n) % n;

  function accorder() {
    creerSons();
    if (!sons) return;
    const t = KC.son.contexte.currentTime, a = ACCORDS[secteur(KC.etat.angle, 6)];
    sons.voix.forEach((v, i) => {
      const ouverture = Math.max(0, Math.min(1, val[1] * 4 - i));
      v.g.gain.setTargetAtTime(ouvert ? 0.035 * ouverture : 0, t, ouvert ? 0.25 : 1.2);
      v.osc.forEach((x) => x.o.frequency.setTargetAtTime(hz(a[i]) * x.mul, t, 0.12));
    });
    const act = KC.bain ? KC.bain.activite() : 0;
    sons.grave.gain.setTargetAtTime(ouvert ? val[2] * (0.03 + 0.06 * act) : 0, t, 0.4);
    sons.filtre.frequency.setTargetAtTime(150 + 520 * act + 90 * Math.sin(t * 0.7), t, 0.3);
    sons.tuyaux.forEach((x) => x.o.frequency.setTargetAtTime(hz(a[0] - 12) * x.mul, t, 0.3));
  }

  function choc(c) {
    if (!ouvert || val[0] < 0.03 || !KC.son.pret) return;
    const t = performance.now();
    if (t - dernierChoc < 90 || (c.force || 0) < 0.06) return;
    dernierChoc = t;
    const rang = Math.max(0, Math.min(11, Math.round((0.2 - (c.r || 0.1)) * 80)));
    KC.son.celesta(PHRASE[rang], Math.min(1, 0.2 + c.force) * val[0], (c.x || 0) * 0.7);
  }

  function suspendre(oui) {
    suspendu = oui;
    if (boutons.susp) { boutons.susp.textContent = oui ? 'Relâcher' : 'Suspendre'; boutons.susp.classList.toggle('actif', oui); }
  }
  function nuit() {
    val.fill(0); poser(); suspendre(false);
  }
  function poser() { tirettes.forEach((t, i) => { t.el.style.setProperty('--v', val[i]); t.el.setAttribute('aria-valuenow', Math.round(val[i] * 100)); }); accorder(); }

  function tirette(i) {
    const e = d.createElement('div'); e.className = 'kc-or-tir'; e.tabIndex = 0;
    e.setAttribute('role', 'slider'); e.setAttribute('aria-label', NOMS[i]); e.setAttribute('aria-valuemin', 0); e.setAttribute('aria-valuemax', 100);
    e.innerHTML = '<div><i></i><b></b></div><span>' + NOMS[i] + '</span>';
    const piste = e.firstChild;
    let pris = false;
    const lire = (ev) => { const r = piste.getBoundingClientRect(); val[i] = Math.max(0, Math.min(1, (ev.clientY - r.top - 17) / (r.height - 34))); poser(); };
    e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); pris = true; try { e.setPointerCapture(ev.pointerId); } catch (x) { /* */ } lire(ev); });
    e.addEventListener('pointermove', (ev) => { if (pris) lire(ev); });
    e.addEventListener('pointerup', () => { pris = false; });
    e.addEventListener('pointercancel', () => { pris = false; });
    e.addEventListener('keydown', (ev) => { if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { val[i] = Math.max(0, Math.min(1, val[i] + (ev.key === 'ArrowDown' ? 0.1 : -0.1))); poser(); ev.preventDefault(); } });
    tirettes[i] = { el: e };
    return e;
  }

  function construire() {
    const st = d.createElement('style');
    st.textContent = '.kc-or{position:absolute;left:50%;bottom:calc(6px + var(--kc-bas));transform:translate(-50%,120%);visibility:hidden;width:min(440px,calc(100% - 8px));padding:10px 10px 6px;border-radius:26px 26px 18px 18px;pointer-events:auto;z-index:3;transition:transform .5s,visibility .5s,opacity .8s;' +
      'background:repeating-linear-gradient(92deg,#0000 0 7px,#ffffff05 7px 9px,#0003 9px 12px),linear-gradient(#3a1d10,#1b0c06);border:1px solid #d8ac5c80;box-shadow:0 -8px 30px #000b,inset 0 1px 0 #ffd99a30;display:flex;flex-direction:column;gap:6px}' +
      '.kc-or.on{transform:translate(-50%,0);visibility:visible}.kc-or-jeux{display:flex;align-items:flex-end;justify-content:space-between;gap:4px}' +
      '.kc-or-tir{--v:0;display:flex;flex-direction:column;align-items:center;gap:2px;width:60px;touch-action:none;cursor:grab;font-size:11px}' +
      '.kc-or-tir div{position:relative;width:52px;height:128px}.kc-or-tir i{position:absolute;left:22px;top:8px;bottom:8px;width:8px;border-radius:4px;background:#0c0503;box-shadow:inset 0 1px 3px #000,0 1px 0 #ffd99a22}' +
      '.kc-or-tir b{position:absolute;left:8px;width:36px;height:34px;top:calc(var(--v) * 94px);border-radius:50%;background:radial-gradient(circle at 36% 30%,#fff3d0,#d9ab5a 40%,#7a531c 75%,#3d2709);box-shadow:0 4px 8px #000a,0 0 calc(var(--v) * 22px) calc(var(--v) * 4px) #ffc86a66}' +
      '.kc-or-rond{position:relative;width:150px;height:150px;flex:none;touch-action:none;cursor:grab}.kc-or-rond svg{width:100%;height:100%;fill:none;stroke:none}' +
      '.kc-or-rond button{position:absolute;left:36px;top:36px;width:78px;height:78px;border-radius:50%;font-size:12px;background:#0d0604;border:1px solid #d8ac5c60}.kc-or-rond button.actif{background:#d8ac5c40;color:#ffe7b3}' +
      '.kc-or-bas{display:flex;justify-content:center;gap:6px}.kc-or-bas button{min-height:40px;padding:0 16px;border-radius:20px;border:1px solid #d8ac5c40}' +
      'body.repos .kc-or{opacity:.14}';
    d.head.appendChild(st);
    console_ = d.createElement('div'); console_.className = 'kc-or';
    const jeux = d.createElement('div'); jeux.className = 'kc-or-jeux';
    const rond = d.createElement('div'); rond.className = 'kc-or-rond';
    let dents = '';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; dents += '<circle cx="' + (75 + 57 * Math.cos(a)).toFixed(1) + '" cy="' + (75 + 57 * Math.sin(a)).toFixed(1) + '" r="' + (i % 2 ? 3 : 5) + '" fill="' + (i % 2 ? '#3d2709' : ['#1f56d8', '#f0a01e', '#b3173a', '#0f8a63', '#6a2aa8', '#f4d989'][i / 2]) + '"/>'; }
    rond.innerHTML = '<svg viewBox="0 0 150 150" aria-hidden="true"><defs><linearGradient id="kcOrL" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3dca4"/><stop offset=".45" stop-color="#8a6428"/><stop offset=".7" stop-color="#e8c884"/><stop offset="1" stop-color="#5a3d15"/></linearGradient></defs>' +
      '<circle cx="75" cy="75" r="57" stroke="url(#kcOrL)" style="stroke:url(#kcOrL);stroke-width:26"/><g class="kc-or-g">' + dents + '</g></svg>';
    anneau = rond.querySelector('g');
    boutons.susp = d.createElement('button'); boutons.susp.type = 'button'; boutons.susp.textContent = 'Suspendre';
    boutons.susp.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    boutons.susp.addEventListener('click', () => suspendre(!suspendu));
    rond.appendChild(boutons.susp);
    // l'anneau : on suit l'angle du doigt autour de son centre
    let a0 = null;
    const angleDe = (ev) => { const r = rond.getBoundingClientRect(); return Math.atan2(r.top + r.height / 2 - ev.clientY, ev.clientX - r.left - r.width / 2); };
    rond.addEventListener('pointerdown', (ev) => { ev.preventDefault(); try { rond.setPointerCapture(ev.pointerId); } catch (x) { /* */ } a0 = angleDe(ev); KC.regler({ main: true }); });
    rond.addEventListener('pointermove', (ev) => {
      if (a0 === null) return;
      const a = angleDe(ev), da = Math.atan2(Math.sin(a - a0), Math.cos(a - a0)); a0 = a;
      KC.regler({ angle: KC.etat.angle + da, main: true });
    });
    const fin = () => { if (a0 !== null) { a0 = null; KC.regler({ main: false }); } };
    rond.addEventListener('pointerup', fin); rond.addEventListener('pointercancel', fin);
    jeux.append(tirette(0), rond, tirette(1), tirette(2));
    const bas = d.createElement('div'); bas.className = 'kc-or-bas';
    for (const [nom, faire] of [
      ['Voûte', () => { const haut = KC.etat.espace === 'lanterne'; KC.interface.aller(haut ? 'tube' : 'lanterne'); }],
      ['Faire nuit', nuit],
      ['Fermer', () => fermer()]
    ]) {
      const b = d.createElement('button'); b.type = 'button'; b.textContent = nom; b.addEventListener('click', faire); bas.appendChild(b); boutons[nom] = b;
    }
    console_.append(jeux, bas);
    d.getElementById('kc-couche').appendChild(console_);
  }

  function ouvrir() {
    if (!console_) construire();
    ouvert = true; poser();
    requestAnimationFrame(() => console_.classList.add('on'));
  }
  function fermer() {
    ouvert = false; suspendre(false);
    if (console_) console_.classList.remove('on');
    accorder();
  }

  KC.orgue = {
    init() {
      sons = null;
      if (branche) return;
      branche = true;
      KC.bus.on('choc', choc);
      // suspendre : la chute s'arrête (le reste du module continue)
      const P = KC.physique;
      if (P && P.pas) { const pas = P.pas.bind(P); P.pas = (dt) => { if (!suspendu) pas(dt); }; }
      KC.bus.on('etat', (e) => { if (e.cles.includes('espace') && !['tube', 'nef', 'lanterne'].includes(KC.etat.espace)) fermer(); });
    },
    pas() {
      if (!ouvert) return;
      accorder();
      const a = KC.etat.angle, c = secteur(a, 12);
      if (cran !== null && c !== cran && val[0] > 0.03 && KC.son.pret) KC.son.celesta(PHRASE[c], 0.6 * val[0], Math.cos(a) * 0.5);
      cran = c;
      if (anneau) anneau.setAttribute('transform', 'rotate(' + ((-a * 180) / Math.PI).toFixed(1) + ' 75 75)');
      if (boutons['Voûte']) { const n = KC.etat.espace === 'lanterne' ? 'Tube' : 'Voûte'; if (boutons['Voûte'].textContent !== n) boutons['Voûte'].textContent = n; }
    },
    ouvrir, fermer, nuit,
    get ouvert() { return ouvert; },
    get suspendu() { return suspendu; },
    jeux: () => val.slice(),
    regler(i, v) { val[i] = v; if (console_) poser(); }
  };
})();
