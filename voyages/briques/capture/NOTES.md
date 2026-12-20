# Capture — enregistrer une vidéo d'un canvas

`MediaRecorder` sur `canvas.captureStream`, format au mieux du navigateur (MP4 H.264 si accepté, sinon WebM VP9/VP8), exporté par `SOCLE.exporter` (feuille de partage ou pont Android). Se masque tout seul si le navigateur ne sait pas enregistrer.
```js
const rec = CAPTURE.creer(canvas, { fps: 30, debit: 6e6, nom: 'mon-film', audio: flux?, duree: 60, surDebut, surFin, erreur });
rec.demarrer();  const f = await rec.arreter();   // { blob, nom, type, duree }
await rec.exporter(f);   rec.bouton(unBouton, { vide: 'Filmer', arret: 'Arrêter' });   // un toucher démarre, le suivant arrête et exporte
CAPTURE.disponible();  rec.enCours;  rec.secondes();
```
Le son : passer un `MediaStream` audio (`audioContext.createMediaStreamDestination().stream`) dans `audio`. Mesure (SwiftShader, 2,5 s) : 590 Ko en MP4. À essayer sur l'appareil : débit et formats de la tablette. Démonstration : `capture-demo.html`.

**Adopteront** : l'éditeur de films du blob ; tous les modules à photo (bouton « Filmer » à côté de « Photographier ») ; le compositeur (export du spectacle en vidéo).
