/* L'Herbier de l'infini — fr-scenes.js : les chapitres « flammes » et « fougère » du voyage (contrat, § 7).
   Des grains de lumière partent des filaments de la fractale et vont se poser sur la figure nouvelle, pendant que
   celle-ci se rassemble ; au retour ils la quittent. Le fondu est piloté par le moteur. */
(function (g) {
  'use strict';
  const H = g.HERB;
  const FR = (g.FR = g.FR || {});
  FR.scenes = FR.scenes || {};
  const N = 2600;
  const doux = (x) => { x = H.borne(x, 0, 1); return x * x * (3 - 2 * x); };

  function scene(genre) {
    const canvas = H.h('canvas', { class: 'scene-voyage', 'aria-hidden': 'true' });
    canvas.style.opacity = '0';
    const grains = H.h('canvas', { class: 'scene-voyage', 'aria-hidden': 'true' });
    let nuage = null, img = null, tirage = null, depuis, vers, teinte, t = 0, images = 0, n = 0, actif = false;

    /* les flammes du chapitre se succèdent d'un passage à l'autre ; la fougère alterne ses spécimens */
    function etatSuivant(palette) {
      n++;
      if (genre === 'flammes') {
        const e = H.flammes.etatDe([0, 3, 2, 1, 4, 5][(n - 1) % 6]);
        e.cadre = H.flammes.sonder(e).cadre;
        return e;
      }
      const e = H.fougere.etatDe([1, 0, 2][(n - 1) % 3]);
      e.vue = H.fougere.cadre(e.regles, canvas.width, canvas.height);
      if (palette && palette.length) e.couleurs = [0, 1, 2, 3].map((i) => eclaircir(palette[(i + 1) % palette.length]));
      return e;
    }
    const eclaircir = (c) => '#' + c.map((v) => Math.round(255 * (0.3 + 0.7 * H.borne(v, 0, 1))).toString(16).padStart(2, '0')).join('');

    function calculer(ms) {
      const t0 = performance.now();
      do tirage(); while (performance.now() - t0 < ms);
      images++;
    }

    return {
      canvas,
      entrer(o) {
        o = o || {};
        const hote = canvas.parentNode || document.getElementById('fr-scenes') || document.body;
        if (!canvas.parentNode) hote.append(canvas);
        if (!grains.parentNode) hote.append(grains);
        const w = Math.max(2, canvas.clientWidth || g.innerWidth), h = Math.max(2, canvas.clientHeight || g.innerHeight);
        const k = Math.min(1, Math.sqrt(420000 / (w * h)));
        canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
        grains.width = canvas.width; grains.height = canvas.height;
        nuage = new H.Nuage(canvas.width, canvas.height);
        img = canvas.getContext('2d').createImageData(canvas.width, canvas.height);
        const etat = etatSuivant(o.palette);
        if (genre === 'flammes') {
          const F = H.flammes.preparer(etat), R = H.flammes.rampe(etat.palette), s = H.flammes.depart(etat.graine);
          tirage = () => H.flammes.tirer(s, etat, F, R, nuage, 6000);
        } else {
          const s = H.fougere.depart(etat.graine);
          tirage = () => { if (nuage.total < 4000000) H.fougere.tirer(s, etat, nuage, null, 8000); };
        }
        nuage.vider(); calculer(25); t = 0; images = 0; actif = true;
        /* arrivées : des points allumés de la figure ; départs : les filaments (ou un anneau s'ils manquent) */
        const rng = H.hasard(5 + n), allumes = [];
        for (let i = 0; i < nuage.d.length; i++) if (nuage.d[i] > 1) allumes.push(i);
        const f = o.filaments, nf = f ? (f.length / 3) | 0 : 0, ex = canvas.width / w, ey = canvas.height / h;
        depuis = new Float32Array(N * 2); vers = new Float32Array(N * 2); teinte = new Uint8Array(N);
        for (let i = 0; i < N; i++) {
          if (nf) { const j = (rng() * nf) | 0; depuis[i * 2] = f[j * 3] * ex; depuis[i * 2 + 1] = f[j * 3 + 1] * ey; }
          else { const a = rng() * 6.283, r = canvas.width * (0.35 + 0.2 * rng()); depuis[i * 2] = canvas.width / 2 + r * Math.cos(a); depuis[i * 2 + 1] = canvas.height / 2 + r * Math.sin(a); }
          const p = allumes.length ? allumes[(rng() * allumes.length) | 0] : 0;
          vers[i * 2] = p % canvas.width; vers[i * 2 + 1] = (p / canvas.width) | 0;
          teinte[i] = (rng() * 3) | 0;
        }
        this.palette = o.palette || [[1, 0.8, 0.4], [0.5, 0.9, 1], [1, 0.5, 0.7]];
      },
      dessiner(dt, o) {
        if (!actif) return;
        const fondu = H.borne(o.fondu == null ? 1 : o.fondu, 0, 1);
        t = o.t == null ? t + dt : o.t;
        if (images < 500) calculer(5);
        if (images < 6 || images % 8 === 0) {
          nuage.developper(img, { exposition: genre === 'flammes' ? 1 : 1.2, gamma: genre === 'flammes' ? 2.6 : 2.2, fond: [5, 6, 12] });
          canvas.getContext('2d').putImageData(img, 0, 0);
        }
        canvas.style.opacity = String(doux(fondu * 1.25 - 0.25));
        /* la figure respire : très lente avancée, un souffle avec la houle */
        const e = 1 + 0.12 * doux(t / 90) + 0.012 * Math.sin((o.houle || 0) * 6.283);
        canvas.style.transform = grains.style.transform = 'scale(' + e.toFixed(4) + ') rotate(' + (genre === 'flammes' ? (t * 0.12).toFixed(2) : 0) + 'deg)';
        const c = grains.getContext('2d');
        c.clearRect(0, 0, grains.width, grains.height);
        const visibles = Math.sin(Math.PI * H.borne(fondu, 0, 1));
        if (visibles <= 0.01) return;
        c.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 3; k++) {
          const col = this.palette[k % this.palette.length];
          c.fillStyle = 'rgba(' + col.map((v) => Math.round(120 + 135 * H.borne(v, 0, 1))).join(',') + ',' + (0.75 * visibles).toFixed(3) + ')';
          c.beginPath();
          for (let i = 0; i < N; i++) {
            if (teinte[i] !== k) continue;
            const retard = (i % 97) / 97 * 0.3, u = doux((fondu - retard) / 0.7), tour = Math.sin(Math.PI * u) * 14 * ((i & 1) ? 1 : -1);
            const x = depuis[i * 2] + (vers[i * 2] - depuis[i * 2]) * u + tour * Math.sin(i), y = depuis[i * 2 + 1] + (vers[i * 2 + 1] - depuis[i * 2 + 1]) * u + tour * Math.cos(i);
            c.rect(x, y, 1.6, 1.6);
          }
          c.fill();
        }
      },
      sortir() { return {}; },
      liberer() {
        actif = false; canvas.style.opacity = '0'; canvas.remove(); grains.remove();
        nuage = null; img = null; tirage = null; depuis = vers = null;
      }
    };
  }
  FR.scenes.flammes = scene('flammes');
  FR.scenes.fougere = scene('fougere');
})(window);
