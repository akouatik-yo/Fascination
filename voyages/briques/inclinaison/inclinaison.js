/* Voyages — inclinaison (brique générique, aucune dépendance, script classique, marche en file://)
   Pencher une surface : au capteur d'orientation de la tablette (calibrage « à plat » sur la position du moment),
   ou au doigt sur un petit disque à bille (le repli quand le capteur manque ou est refusé). Une seule valeur en sort :
   une pente { x, y } dans le disque unité (x vers la droite de l'écran, y vers le haut), déjà tournée selon
   l'orientation de l'écran (portrait, paysage, retourné). D'après la pente d'Aquarêve ; sert au sable, à la lave, à Abysses.

   const inc = INCLINAISON.creer({
     disque,            // facultatif : élément du disque au doigt (glisser = pencher, double appui = à plat)
     bille,             // facultatif : élément déplacé dans le disque (sinon, l'hôte dessine lui-même avec inc.valeur())
     amplitude: 28,     // degrés de capteur pour une pente pleine (1)
     zoneMorte: 0.04,   // sous cette pente, le capteur rend 0 (la main tremble)
     course: 0.38,      // rayon utile du disque, en fraction de sa largeur (la bille va jusque-là)
     attente: 1000,     // ms sans aucune mesure du capteur → « absent »
     surChange(x, y, source),        // source : 'doigt' | 'capteur' | 'code'
     surCapteur(etat),               // 'actif' | 'attente' | 'absent' | 'refuse' | 'arrete' | 'recalibre'
     surDebutDoigt(),                // le doigt prend le disque (l'hôte interrompt ce qui penchait à sa place)
   });
   inc.capteur(true | false) → Promise<bool>   // demande l'accès (iOS : permission, à appeler dans un geste), calibre
   inc.calibrer()   inc.aPlat()   inc.regler(x, y)   inc.valeur() → { x, y, source, capteur, actif, doigt }
   inc.majBille()   inc.detruire()
   INCLINAISON.depuisOrientation(beta, gamma, angleEcran, ref, amplitude) → { x, y, gx, gy }   (calcul pur, pour les essais)
*/
(function () {
  'use strict';
  const RAD = Math.PI / 180;
  const angleEcran = () => {
    const a = (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (typeof window.orientation === 'number' ? window.orientation : 0);
    return ((a % 360) + 360) % 360;
  };
  // Composantes de la gravité dans le plan de l'appareil (beta : avant/arrière, gamma : gauche/droite), comparées à la référence,
  // rapportées à l'amplitude, puis tournées dans le repère de l'écran.
  function depuisOrientation(beta, gamma, ang, ref, amplitude) {
    const b = beta * RAD, g = gamma * RAD;
    const gx = Math.sin(g) * Math.cos(b), gy = -Math.sin(b);
    const r = ref || { gx, gy }, sc = 1 / Math.sin((amplitude || 28) * RAD);
    const dx = (gx - r.gx) * sc, dy = (gy - r.gy) * sc;
    let x = dx, y = dy;
    if (ang === 90) { x = -dy; y = dx; } else if (ang === 180) { x = -dx; y = -dy; } else if (ang === 270) { x = dy; y = -dx; }
    return { x, y, gx, gy };
  }
  const borner = (x, y, morte) => { const l = Math.hypot(x, y); if (l < (morte || 0)) return [0, 0]; if (l > 1) return [x / l, y / l]; return [x, y]; };

  function creer(o) {
    o = o || {};
    const amplitude = o.amplitude || 28, morte = o.zoneMorte == null ? 0.04 : o.zoneMorte, course = o.course || 0.38, attente = o.attente || 1000;
    const S = { x: 0, y: 0, source: 'aucune', capteur: false, actif: false, ref: null, minuterie: 0, doigt: false, dernierAppui: 0, pid: null };
    const changer = (x, y, source) => { S.x = x; S.y = y; S.source = source; majBille(); if (o.surChange) o.surChange(x, y, source); };
    const signaler = (e) => { if (o.surCapteur) o.surCapteur(e); };
    function majBille() {
      if (!o.bille || !o.disque) return;
      const r = (o.disque.getBoundingClientRect().width || 66) * course;
      o.bille.style.transform = 'translate(-50%,-50%) translate(' + (S.x * r).toFixed(1) + 'px,' + (-S.y * r).toFixed(1) + 'px)';
    }
    function surOrientation(e) {
      if (!S.capteur || e.beta == null || e.gamma == null) return;
      clearTimeout(S.minuterie);
      if (!S.actif) { S.actif = true; signaler('actif'); }
      const v = depuisOrientation(e.beta, e.gamma, angleEcran(), S.ref, amplitude);
      if (!S.ref) S.ref = { gx: v.gx, gy: v.gy };
      const [x, y] = borner(v.x, v.y, morte);
      changer(x, y, 'capteur');
    }
    function arreterCapteur(silence) {
      clearTimeout(S.minuterie); window.removeEventListener('deviceorientation', surOrientation, true);
      const etait = S.capteur; S.capteur = false; S.actif = false; S.ref = null;
      if (etait && !silence) signaler('arrete');
    }
    function capteur(on) {
      if (on === false) { arreterCapteur(); return Promise.resolve(false); }
      if (!('DeviceOrientationEvent' in window)) { signaler('absent'); return Promise.resolve(false); }
      const lancer = () => {
        arreterCapteur(true);
        S.capteur = true; S.actif = false; S.ref = null;
        window.addEventListener('deviceorientation', surOrientation, true);
        S.minuterie = setTimeout(() => { if (S.capteur && !S.actif) { arreterCapteur(true); signaler('absent'); } }, attente);
        signaler('attente');
        return true;
      };
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        return DeviceOrientationEvent.requestPermission().then((r) => { if (r === 'granted') return lancer(); signaler('refuse'); return false; }).catch(() => { signaler('refuse'); return false; });
      }
      return Promise.resolve(lancer());
    }
    function calibrer() { if (S.capteur) { S.ref = null; signaler('recalibre'); } }
    function aPlat() { calibrer(); changer(0, 0, S.capteur ? 'capteur' : 'doigt'); }
    function regler(x, y) { const [a, b] = borner(x, y, 0); changer(a, b, 'code'); }
    // le disque au doigt
    function depuisDoigt(e) {
      const r = o.disque.getBoundingClientRect(), m = r.width * course;
      const [x, y] = borner((e.clientX - (r.left + r.width / 2)) / m, -(e.clientY - (r.top + r.height / 2)) / m, 0);
      changer(x, y, 'doigt');
    }
    const bas = (e) => {
      e.stopPropagation();
      const t = performance.now();
      if (t - S.dernierAppui < 300) { S.dernierAppui = 0; aPlat(); return; }
      S.dernierAppui = t;
      if (S.capteur) arreterCapteur();
      if (o.surDebutDoigt) o.surDebutDoigt();
      S.doigt = true; S.pid = e.pointerId; try { o.disque.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
      depuisDoigt(e);
    };
    const bouge = (e) => { if (S.doigt && e.pointerId === S.pid) depuisDoigt(e); };
    const haut = (e) => { if (!S.doigt) return; S.doigt = false; try { o.disque.releasePointerCapture(e.pointerId); } catch (_) { /* rien */ } };
    if (o.disque) {
      o.disque.style.touchAction = 'none';
      o.disque.addEventListener('pointerdown', bas); o.disque.addEventListener('pointermove', bouge);
      o.disque.addEventListener('pointerup', haut); o.disque.addEventListener('pointercancel', haut);
    }
    function detruire() {
      arreterCapteur(true);
      if (o.disque) { o.disque.removeEventListener('pointerdown', bas); o.disque.removeEventListener('pointermove', bouge); o.disque.removeEventListener('pointerup', haut); o.disque.removeEventListener('pointercancel', haut); }
    }
    const valeur = () => ({ x: S.x, y: S.y, source: S.source, capteur: S.capteur, actif: S.actif, doigt: S.doigt });
    return { capteur, calibrer, aPlat, regler, valeur, majBille, detruire, _orientation: surOrientation };
  }

  const INCLINAISON = { creer, depuisOrientation };
  if (typeof window !== 'undefined') window.INCLINAISON = INCLINAISON;
})();
