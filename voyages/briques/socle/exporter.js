/* Voyages · socle · exporter : photo, tableau, sauvegarde, texte… vers l'appareil.
   SOCLE.exporter(donnee, nomFichier, type, opt) → Promise<'android'|'partage'|'telechargement'|false>
     donnee : Blob, data: URL, canvas, ArrayBuffer/Uint8Array ou texte. type : « image/png »… (déduit du nom si absent).
   Chemin : 1. application Android : pont Java window.VoyagesAndroid ; 2. navigator.share avec fichiers (téléphone) ; 3. <a download> (ordinateur).
   opt : { mode:'enregistrer'|'partager' } (dans l'application, « enregistrer » copie dans Téléchargements/Images, « partager » ouvre la feuille d'Android),
         { telecharger:true } évite la feuille de partage du navigateur, { message:false } n'affiche pas la confirmation.
   Le pont attend VoyagesAndroid.enregistrer(base64, nom, type) et VoyagesAndroid.partager(base64, nom, type) → true/false. */
(function (g) {
  'use strict';
  const S = (g.SOCLE = g.SOCLE || {});
  const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', json: 'application/json', txt: 'text/plain', csv: 'text/csv', html: 'text/html', svg: 'image/svg+xml', webm: 'video/webm', mp4: 'video/mp4', wav: 'audio/wav', ogg: 'audio/ogg', mid: 'audio/midi', gif: 'image/gif' };
  const typeDe = (nom) => TYPES[(String(nom).split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
  function dataUrlEnBlob(u) {
    const i = u.indexOf(','), m = /^data:([^;,]*)/.exec(u), bin = /;base64/.test(u.slice(0, i)) ? atob(u.slice(i + 1)) : decodeURIComponent(u.slice(i + 1));
    const a = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
    return new Blob([a], { type: (m && m[1]) || 'application/octet-stream' });
  }
  async function enBlob(donnee, type) {
    if (donnee instanceof Blob) return donnee;
    if (donnee && donnee.toBlob) return new Promise((ok) => donnee.toBlob((b) => ok(b), type && /^image\//.test(type) ? type : 'image/png', 0.95));
    if (donnee instanceof ArrayBuffer || ArrayBuffer.isView(donnee)) return new Blob([donnee], { type });
    if (typeof donnee === 'string') return /^data:/.test(donnee) ? dataUrlEnBlob(donnee) : new Blob([donnee], { type: type || 'text/plain' });
    throw new Error('exporter : donnée inconnue');
  }
  const blobEnBase64 = (b) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = ko; r.readAsDataURL(b); });
  const pont = () => (g.VoyagesAndroid && (typeof g.VoyagesAndroid.enregistrer === 'function' || typeof g.VoyagesAndroid.partager === 'function')) ? g.VoyagesAndroid : null;
  function toast(txt) {
    try {
      const t = document.createElement('div'); t.textContent = txt; t.setAttribute('role', 'status');
      t.style.cssText = 'position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483000;max-width:88vw;padding:10px 16px;border-radius:14px;background:rgba(10,8,16,.86);color:#f3ecdc;font:400 14px/1.35 var(--v-sans,system-ui,sans-serif);text-align:center;transition:opacity .5s;pointer-events:none';
      document.body.appendChild(t); setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.remove(), 600); }, 2200);
    } catch (e) { /* */ }
  }
  async function exporter(donnee, nom, type, opt) {
    nom = nom || 'voyages'; type = type || typeDe(nom); opt = opt || {};
    const blob = await enBlob(donnee, type); if (!blob) return false;
    const typeFinal = blob.type && blob.type !== 'application/octet-stream' ? blob.type : type;
    if (g.ESSAI_PROFIL && g.ESSAI_PROFIL.actif && !g.ESSAI_PROFIL.outil(nom)) { g.ESSAI_PROFIL.noter(nom, blob.size); return 'essai'; } // profil d'essai : rien n'est écrit chez la personne
    try { g.dispatchEvent(new CustomEvent('voyages-export', { detail: { nom, taille: blob.size, t: Date.now() } })); } catch (e) { /* */ }
    const A = pont();
    if (A) {
      try {
        const b64 = await blobEnBase64(blob);
        const partager = opt.mode === 'partager' && typeof A.partager === 'function';
        const ok = partager ? A.partager(b64, nom, typeFinal) : (typeof A.enregistrer === 'function' ? A.enregistrer(b64, nom, typeFinal) : A.partager(b64, nom, typeFinal));
        if (ok !== false) { if (!partager && opt.message !== false) toast('Enregistré : ' + nom); return 'android'; }
      } catch (e) { console.error(e); }
    }
    try {
      const f = new File([blob], nom, { type: typeFinal });
      if (!opt.telecharger && navigator.canShare && navigator.canShare({ files: [f] }) && navigator.share) { await navigator.share({ files: [f], title: nom }); return 'partage'; }
    } catch (e) { if (e && e.name === 'AbortError') return false; }
    try {
      const u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = nom; a.rel = 'noopener'; a.style.display = 'none'; document.body.appendChild(a); a.click();
      setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 4000);
      return 'telechargement';
    } catch (e) { console.error(e); return false; }
  }
  exporter.estApp = () => !!pont();
  exporter.typeDe = typeDe;
  S.exporter = exporter;
})(typeof window !== 'undefined' ? window : globalThis);
