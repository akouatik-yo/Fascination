/* Voyages · socle · garde de contexte WebGL.
   Dans l'application, Android peut reprendre le contexte WebGL quand l'écran s'éteint ou que l'application passe en arrière-plan :
   sans garde, la page reste noire. SOCLE.gardeGL(canvas, { perdu(), restaure() }) :
     - empêche l'abandon (preventDefault), arrête ton rendu via perdu(), affiche un message discret ;
     - à la restauration, appelle restaure() : recrée là TOUTES tes ressources GL (programmes, textures, tampons, cibles) puis reprends la boucle ;
     - si rien ne revient au bout de 4 s, le message propose « Relancer » (rechargement de la page).
   Retourne { estPerdu(), forcerPerte(), forcerRetour(), detruire() } ; forcerPerte/Retour servent aux essais (extension WEBGL_lose_context).
   Fonctionne avec WebGL1/2 et avec three.js (canvas = renderer.domElement). */
(function (g) {
  'use strict';
  const S = (g.SOCLE = g.SOCLE || {});
  let styleMis = false;
  function style() {
    if (styleMis || !document.head) return; styleMis = true;
    const s = document.createElement('style');
    s.textContent = '.socle-gl-msg{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483000;max-width:min(88vw,360px);padding:10px 16px;border-radius:14px;background:rgba(10,8,16,.82);color:#f3ecdc;font:400 14px/1.35 var(--v-sans,system-ui,sans-serif);text-align:center;pointer-events:none;opacity:0;transition:opacity .4s;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}.socle-gl-msg.on{opacity:1}.socle-gl-msg button{pointer-events:auto;margin-left:10px;min-height:40px;padding:0 14px;border:1px solid #f3ecdc66;border-radius:20px;background:transparent;color:inherit;font:inherit;cursor:pointer}';
    document.head.appendChild(s);
  }
  S.gardeGL = function (canvas, cb) {
    cb = cb || {}; style();
    let perdu = false, minuteur = 0, msg = null, mort = false;
    function montrer(relance) {
      if (!msg) { msg = document.createElement('div'); msg.className = 'socle-gl-msg'; msg.setAttribute('role', 'status'); document.body.appendChild(msg); }
      msg.textContent = relance ? 'L’image ne revient pas.' : 'L’image se reconstruit, un instant…';
      if (relance) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Relancer'; b.onclick = () => location.reload(); msg.appendChild(b); }
      const m = msg; requestAnimationFrame(() => m.classList.add('on'));
    }
    function cacher() { clearTimeout(minuteur); if (msg) { msg.classList.remove('on'); const m = msg; msg = null; setTimeout(() => m.remove(), 450); } }
    const surPerte = (e) => {
      if (mort) return; e.preventDefault(); perdu = true;
      try { cb.perdu && cb.perdu(e); } catch (x) { console.error(x); }
      clearTimeout(minuteur); montrer(false); minuteur = setTimeout(() => { if (perdu) montrer(true); }, 4000);
    };
    const surRetour = (e) => {
      if (mort) return; perdu = false; cacher();
      try { cb.restaure && cb.restaure(e); } catch (x) { console.error(x); }
    };
    canvas.addEventListener('webglcontextlost', surPerte, false);
    canvas.addEventListener('webglcontextrestored', surRetour, false);
    const vis = () => { if (!document.hidden && perdu) { clearTimeout(minuteur); montrer(false); minuteur = setTimeout(() => { if (perdu) montrer(true); }, 1500); } };
    document.addEventListener('visibilitychange', vis);
    let extPerte = null; // prise au moment de la perte forcée (le contexte vit encore) : un contexte perdu ne la rend plus ; on ne crée jamais de contexte ici
    return {
      estPerdu: () => perdu,
      forcerPerte() { if (!extPerte) { try { const c = canvas.getContext('webgl2') || canvas.getContext('webgl'); extPerte = c && c.getExtension('WEBGL_lose_context'); } catch (e) { /* */ } } if (extPerte) extPerte.loseContext(); return !!extPerte; },
      forcerRetour() { if (extPerte) extPerte.restoreContext(); return !!extPerte; },
      detruire() { mort = true; canvas.removeEventListener('webglcontextlost', surPerte); canvas.removeEventListener('webglcontextrestored', surRetour); document.removeEventListener('visibilitychange', vis); cacher(); }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
