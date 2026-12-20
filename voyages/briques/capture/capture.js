/* Voyages · capture — enregistrement vidéo d'un canvas (MediaRecorder), exporté par SOCLE.exporter. Global CAPTURE. Voir NOTES.md.
   const rec = CAPTURE.creer(canvas, { fps: 30, debit: 6e6, audio: flux?, duree: 60 });
   rec.demarrer(); … const f = await rec.arreter();  // { blob, nom, type, duree }
   await rec.exporter(f);  // partage Android, feuille de partage ou téléchargement
   CAPTURE.disponible() : false si le navigateur ne sait pas enregistrer (la brique ne casse rien, le bouton se masque). */
(function (g) {
  'use strict';
  const TYPES = ['video/mp4;codecs=avc1.42E01E', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
  function typeChoisi(prefere) {
    if (!g.MediaRecorder || !MediaRecorder.isTypeSupported) return null;
    const l = prefere ? [prefere].concat(TYPES) : TYPES; for (const t of l) { try { if (MediaRecorder.isTypeSupported(t)) return t; } catch (e) { /* */ } } return null;
  }
  const disponible = () => !!(g.MediaRecorder && HTMLCanvasElement.prototype.captureStream && typeChoisi());
  const ext = (t) => (/mp4/.test(t) ? 'mp4' : 'webm');
  function creer(canvas, o) {
    o = o || {}; let mr = null, morceaux = [], t0 = 0, flux = null, minuteur = 0, fin = null;
    const R = {
      type: typeChoisi(o.type), disponible,
      get enCours() { return !!mr && mr.state === 'recording'; },
      demarrer() {
        if (R.enCours) return true; if (!disponible() || !R.type) { o.erreur && o.erreur('Ce navigateur ne sait pas enregistrer de vidéo.'); return false; }
        try {
          flux = canvas.captureStream(o.fps || 30);
          if (o.audio) o.audio.getAudioTracks().forEach((p) => flux.addTrack(p));
          mr = new MediaRecorder(flux, { mimeType: R.type, videoBitsPerSecond: o.debit || 6e6 }); morceaux = [];
          mr.ondataavailable = (e) => { if (e.data && e.data.size) morceaux.push(e.data); };
          mr.onstop = () => { const blob = new Blob(morceaux, { type: R.type.split(';')[0] }); const f = { blob, type: blob.type, nom: (o.nom || 'voyages') + '-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.' + ext(R.type), duree: (performance.now() - t0) / 1000 }; flux.getTracks().forEach((p) => p.stop()); mr = null; fin && fin(f); fin = null; };
          mr.start(1000); t0 = performance.now(); o.surDebut && o.surDebut();
          if (o.duree) minuteur = setTimeout(() => R.arreter(), o.duree * 1000);
          return true;
        } catch (e) { mr = null; o.erreur && o.erreur(e.message); return false; }
      },
      arreter() { clearTimeout(minuteur); if (!mr) return Promise.resolve(null); return new Promise((res) => { fin = res; try { mr.stop(); } catch (e) { res(null); } }).then((f) => { o.surFin && o.surFin(f); return f; }); },
      secondes: () => (R.enCours ? (performance.now() - t0) / 1000 : 0),
      async exporter(f) { if (!f) return false; if (g.SOCLE && g.SOCLE.exporter) return g.SOCLE.exporter(f.blob, f.nom, f.type, { mode: 'partager' }); return false; },
      /* Bouton « Enregistrer » prêt à poser : un toucher démarre, le suivant arrête et exporte. */
      bouton(btn, tx) {
        tx = tx || {}; if (!disponible()) { btn.hidden = true; return; } const vide = tx.vide || 'Filmer', arret = tx.arret || 'Arrêter';
        btn.textContent = vide; btn.setAttribute('aria-pressed', 'false'); let tic = 0;
        btn.onclick = async () => {
          if (!R.enCours) { if (R.demarrer()) { btn.setAttribute('aria-pressed', 'true'); tic = setInterval(() => { btn.textContent = arret + ' · ' + Math.round(R.secondes()) + ' s'; }, 500); btn.textContent = arret; } return; }
          clearInterval(tic); btn.textContent = vide; btn.setAttribute('aria-pressed', 'false'); const f = await R.arreter(); if (f) await R.exporter(f);
        };
      }
    };
    return R;
  }
  g.CAPTURE = { creer, disponible, typeChoisi };
})(typeof window !== 'undefined' ? window : globalThis);
