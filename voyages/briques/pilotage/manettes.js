/* Les manettes au pouce — brique générique (indépendante de tout module).
   Deux disques à capture du pointeur, zone morte, courbe de réponse (puissance 1,32), clavier (ZQSD, WASD, flèches, R/X),
   remise à zéro quand la fenêtre perd le focus, quand un panneau s'ouvre ou quand le jeu se met en pause.
   Aucune dépendance, JavaScript simple, marche en file://.

   const m = MANETTES.creer({
     hote,                        // élément qui reçoit les disques (position: absolute/fixed attendu dans son feuillet)
     manettes: [                  // un disque par entrée ; id sert de classe et d'identifiant
       { id: 'pad0', etiquette: 'Dérive · Gaz' },
       { id: 'pad1', etiquette: 'Cap · Prof.'  }
     ],
     sortie: [[0, 0], [0, 0]],    // tableaux remplis en place : sortie[j] = [x, y] de -1 à 1 (y vers le bas, comme l'écran)
     touches: new Set(),          // facultatif : ensemble rempli des touches tenues (minuscules), pour un hôte qui les lit lui-même
     liste: ['w','a','s','d','z','q','r','x','arrowleft','arrowright'],   // touches prises en charge (défaut ci-contre)
     classe: 'pad',               // classe du disque (défaut 'mn-disque') ; la pastille intérieure est un <i>, l'étiquette un <span>
     style: true,                 // injecter la feuille de style par défaut (false : l'hôte met en forme)
     zoneMorte: 0.065, puissance: 1.32, course: 0.34,   // zone morte (part du rayon utile), exposant de la courbe, course de la pastille (part du diamètre)
     surChange(j, x, y)           // facultatif, à chaque changement
   });
   m.actif(true|false)   // montre ou cache les disques ; cacher remet tout à zéro
   m.remettre()          // zéro partout, touches relâchées
   m.touche(evenement, bas)  // à brancher si l'hôte gère lui-même le clavier ; rend true si la touche est prise en charge
   m.detruire()
   MANETTES.courbe(d, rayon, { zoneMorte, puissance }) → amplitude 0..1      (la courbe de réponse, utilisable seule)
   MANETTES.axesDuClavier(touches) → [[x,y],[x,y]]                            (somme clavier, pour un hôte qui n'a pas de disque)  */
(function (racine) {
  'use strict';
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);

  /** Amplitude 0..1 d'un déplacement de pastille : zone morte, puis puissance. */
  function courbe(d, rayon, o) {
    o = o || {};
    const zm = o.zoneMorte == null ? 0.065 : o.zoneMorte, p = o.puissance == null ? 1.32 : o.puissance;
    return Math.pow(borne((d / Math.max(1e-6, rayon) - zm) / (1 - zm), 0, 1), p);
  }
  // Côté gauche : ZQSD / WASD (x : D − Q ou A, y : S − W ou Z) ; côté droit : flèches gauche/droite (cap) et R/X (monter/descendre).
  function axesDuClavier(t) {
    const a = (k) => (t.has(k) ? 1 : 0);
    return [
      [clamp1(a('d') - a('q') - a('a')), clamp1(a('s') - a('w') - a('z'))],
      [clamp1(a('arrowright') - a('arrowleft')), clamp1(a('x') - a('r'))]
    ];
  }
  const clamp1 = (x) => borne(x, -1, 1);

  const CSS = '.mn-disque{position:absolute;bottom:22%;--taille:clamp(94px,min(16vw,23vh),190px);width:var(--taille);height:var(--taille);touch-action:none;pointer-events:auto;user-select:none;border-radius:50%;' +
    'background:radial-gradient(circle,#68e6ef14 0%,#05172452 55%,#05141c8f 70%),linear-gradient(90deg,transparent 49.4%,#7dc5d66b 50%,transparent 50.6%),linear-gradient(transparent 49.4%,#7dc5d66b 50%,transparent 50.6%);' +
    'border:1px solid #9cfaff77;box-shadow:0 0 0 4px #0f202740,inset 0 0 25px #21627755}' +
    '.mn-disque i{position:absolute;inset:33%;border-radius:50%;background:radial-gradient(circle at 41% 28%,#97dce9b8,#15455ee8 61%,#04121a);border:1px solid #99faffbb;box-shadow:0 4px 10px #0006}' +
    '.mn-disque span{position:absolute;top:106%;width:100%;text-align:center;font:11px ui-monospace,monospace;letter-spacing:.06em;color:#c6ffff;text-shadow:0 2px 6px #000;white-space:nowrap}';
  let styleMis = false;

  function creer(o) {
    o = o || {};
    const hote = o.hote || document.body, classe = o.classe || 'mn-disque';
    const defs = o.manettes || [{ id: 'mn0', etiquette: '' }, { id: 'mn1', etiquette: '' }];
    const sortie = o.sortie || defs.map(() => [0, 0]);
    const touches = o.touches || new Set();
    const liste = new Set(o.liste || ['w', 'a', 's', 'd', 'z', 'q', 'r', 'x', 'arrowleft', 'arrowright']);
    const zm = o.zoneMorte == null ? 0.065 : o.zoneMorte, pu = o.puissance == null ? 1.32 : o.puissance, course = o.course == null ? 0.34 : o.course;
    if (o.style !== false && !styleMis) { styleMis = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
    const disques = defs.map((d, j) => {
      const e = document.createElement('div');
      e.className = classe; e.id = d.id || ('mn' + j);
      e.innerHTML = '<i></i><span>' + (d.etiquette || '') + '</span>';
      e.setAttribute('role', 'group'); e.setAttribute('aria-label', d.etiquette || 'Manette ' + (j + 1));
      hote.appendChild(e); e.pid = null;
      const bouge = (ev) => {
        if (ev.pointerId !== e.pid) return;
        const b = e.getBoundingClientRect(), x = ev.clientX - b.left - b.width / 2, y = ev.clientY - b.top - b.height / 2;
        const dist = Math.hypot(x, y), max = course * b.width, k = Math.min(dist, max) / Math.max(dist, 1);
        const amp = courbe(dist, max, { zoneMorte: zm, puissance: pu });
        sortie[j][0] = (x / Math.max(1, dist)) * amp; sortie[j][1] = (y / Math.max(1, dist)) * amp;
        e.firstChild.style.transform = 'translate(' + x * k + 'px,' + y * k + 'px)';
        if (o.surChange) o.surChange(j, sortie[j][0], sortie[j][1]);
      };
      const fin = (ev) => {
        if (e.pid !== ev.pointerId) return;
        sortie[j][0] = sortie[j][1] = 0; e.pid = null; e.firstChild.style.transform = '';
        if (o.surChange) o.surChange(j, 0, 0);
      };
      e.onpointerdown = (ev) => { if (e.pid != null) return; e.pid = ev.pointerId; try { e.setPointerCapture(e.pid); } catch (_) {} bouge(ev); };
      e.onpointermove = bouge;
      e.onlostpointercapture = e.onpointerup = e.onpointercancel = fin;
      return e;
    });
    function remettre() {
      touches.clear();
      for (const s of sortie) s[0] = s[1] = 0;
      for (const e of disques) { e.pid = null; e.firstChild.style.transform = ''; }
    }
    function actif(on) {
      for (const e of disques) e.style.display = on ? 'block' : 'none';
      if (!on) remettre();
    }
    // Clavier : on garde seulement les touches de la liste ; elles restent dans l'ensemble tant qu'elles sont tenues.
    function touche(ev, bas) {
      const k = String(ev.key || '').toLowerCase();
      if (!liste.has(k)) return false;
      if (bas) touches.add(k); else touches.delete(k);
      return true;
    }
    const auFocus = () => remettre();
    window.addEventListener('blur', auFocus);
    function detruire() {
      window.removeEventListener('blur', auFocus);
      for (const e of disques) e.remove();
    }
    return { disques, sortie, touches, actif, remettre, touche, detruire, courbe: (d, r) => courbe(d, r, { zoneMorte: zm, puissance: pu }) };
  }

  racine.MANETTES = { creer, courbe, axesDuClavier };
})(typeof window !== 'undefined' ? window : globalThis);
