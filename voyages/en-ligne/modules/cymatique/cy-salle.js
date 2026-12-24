/* La Note qu'on peut ramasser — la salle du concert : une même table de noyer, un mur dans la pénombre, une seule
   lampe, la lueur du feu partagée, et la vague qui porte la note d'un instrument à l'autre (ralentie pour être vue).
   Dessin en 2D : le décor et les lumières sont peints une fois par mise en page, puis seulement composés. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {});
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const ECRASE = 0.42;                 // un cercle posé sur la table se voit comme une ellipse
  const DUREE = 2.2;

  const toile = (l, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(l)); c.height = Math.max(1, Math.round(h)); return c; };

  // le noyer, répété en miroir sur une grande largeur (fil du bois à l'horizontale)
  let bois = null, attenteBois = null;
  function chargerBois(puis) {
    if (bois) return puis();
    if (!attenteBois) {
      attenteBois = [];
      const faire = (im) => {
        const n = 512, grand = toile(n * 8, n * 2), g = grand.getContext('2d');
        if (im) for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
          g.save(); g.translate(i * n + (i % 2 ? n : 0), j * n + (j % 2 ? n : 0)); g.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1); g.drawImage(im, 0, 0, n, n); g.restore();
        } else { g.fillStyle = '#4a2210'; g.fillRect(0, 0, grand.width, grand.height); }
        bois = grand;
        attenteBois.splice(0).forEach((f) => f());
      };
      const src = CY.images && CY.images.noyer;
      if (!src) faire(null);
      else { const im = new Image(); im.onload = () => faire(im); im.onerror = () => faire(null); im.src = src; }
    }
    if (bois) return puis();
    attenteBois.push(puis);
  }

  CY.salle = function (hote, scene) {
    const fond = toile(1, 1), voile = toile(1, 1);
    fond.className = 'cy-salle-fond'; voile.className = 'cy-salle-voile';
    hote.appendChild(fond);
    const gf = fond.getContext('2d'), gv = voile.getContext('2d');
    let L = 1, H = 1, zt = 0, yb = 0, base = null, feu = null, halo = null, ombres = null, pieces = [], ondes = [], lueur = 0, clef = '';

    // ───── la mise en page : mur, table en perspective, lumières ─────
    function peindre(l, h, geo) {
      L = Math.max(2, Math.round(l)); H = Math.max(2, Math.round(h)); zt = geo.haut; yb = geo.bord;
      fond.width = L; fond.height = H; voile.width = L; voile.height = H;
      base = toile(L, H); feu = toile(L, H); ombres = toile(L, H);
      chargerBois(() => { decor(); posee(); });
    }
    function decor() {
      const g = base.getContext('2d');
      // le mur : des panneaux du même noyer, presque éteints
      const pan = Math.max(120, Math.min(L, H) * 0.3);
      for (let x = (L / 2) % pan - pan; x < L; x += pan) {
        g.save(); g.translate(x + pan, 0); g.rotate(Math.PI / 2);
        g.drawImage(bois, ((x + pan * 7) % 900), 40, yb, pan, 0, 0, yb, pan);
        g.restore();
        g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x - 2, 0, 4, yb);
        g.fillStyle = 'rgba(255,215,160,.05)'; g.fillRect(x + 3, 0, 1, yb);
      }
      let d = g.createLinearGradient(0, 0, 0, yb);
      d.addColorStop(0, 'rgba(5,5,9,.95)'); d.addColorStop(0.55, 'rgba(8,6,9,.86)'); d.addColorStop(1, 'rgba(12,7,8,.72)');
      g.fillStyle = d; g.fillRect(0, 0, L, yb);
      // la table, d'un seul tenant : ligne par ligne, le bois se resserre vers le fond
      const y0 = yb - H * 0.3, pres = H - y0;
      for (let y = Math.floor(yb); y < H; y += 2) {
        const z = pres / (y - y0);                              // 1 au premier plan, plus grand au fond
        const sl = Math.min(bois.width, L * 1.1 * z), v = (z * 620) % (bois.height - 2);
        g.drawImage(bois, (bois.width - sl) / 2, v, sl, 2, 0, y, L, 2.6);
      }
      // une seule lampe, en haut à gauche ; le reste s'enfonce
      g.globalCompositeOperation = 'multiply';
      d = g.createRadialGradient(L * 0.2, yb + (H - yb) * 0.25, 0, L * 0.35, yb + (H - yb) * 0.4, Math.max(L, H - yb) * 0.95);
      d.addColorStop(0, '#d9b08a'); d.addColorStop(0.45, '#7c5a4c'); d.addColorStop(1, '#201a22');
      g.fillStyle = d; g.fillRect(0, yb, L, H - yb);
      g.globalCompositeOperation = 'source-over';
      // le fond de la table se perd dans l'ombre, son arête accroche la lumière
      d = g.createLinearGradient(0, yb, 0, yb + (H - yb) * 0.25);
      d.addColorStop(0, 'rgba(6,4,7,.7)'); d.addColorStop(1, 'rgba(6,4,7,0)');
      g.fillStyle = d; g.fillRect(0, yb, L, (H - yb) * 0.25);
      g.fillStyle = 'rgba(255,200,130,.22)'; g.fillRect(0, yb - 1, L, 1.2);
    }
    // ombres de contact et lueur du feu : dépendent de la place des instruments
    function posee(liste, foyer) {
      if (liste) pieces = liste;
      if (!bois || !ombres) return;
      const g = ombres.getContext('2d'); g.clearRect(0, 0, L, H);
      for (const p of pieces) {
        const e = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        e.addColorStop(0, 'rgba(0,0,0,.72)'); e.addColorStop(0.55, 'rgba(0,0,0,.4)'); e.addColorStop(1, 'rgba(0,0,0,0)');
        g.save(); g.translate(p.x + p.l * 0.03, p.y); g.scale(p.l * 0.56, p.p); g.fillStyle = e; g.fillRect(-1, -1, 2, 2); g.restore();
      }
      if (foyer) halo = foyer;
      if (halo) teinter(halo);
    }
    function teinter(f) {
      const c = f.couleur, rgb = (k) => 'rgba(' + Math.round(255 * Math.min(1, c[0])) + ',' + Math.round(255 * Math.min(1, c[1])) + ',' + Math.round(255 * Math.min(1, c[2])) + ',' + k + ')';
      clef = c.join(); const g = feu.getContext('2d');
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, L, H);
      // la table éclairée : le bois lui-même, teinté par le feu
      const y0 = yb - H * 0.3, pres = H - y0;
      for (let y = Math.floor(yb); y < H; y += 3) {
        const z = pres / (y - y0), sl = Math.min(bois.width, L * 1.1 * z), v = (z * 620) % (bois.height - 3);
        g.drawImage(bois, (bois.width - sl) / 2, v, sl, 3, 0, y, L, 3.6);
      }
      g.globalCompositeOperation = 'multiply'; g.fillStyle = rgb(1); g.fillRect(0, yb, L, H - yb);
      g.globalCompositeOperation = 'destination-in';
      let d = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      d.addColorStop(0, 'rgba(0,0,0,1)'); d.addColorStop(0.35, 'rgba(0,0,0,.55)'); d.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(f.x, f.y + 10); g.scale(Math.max(L * 0.75, 260), (H - yb) * 0.85); g.fillStyle = d; g.fillRect(-4, -4, 8, 8); g.restore();
      // et sa lueur sur le mur
      g.globalCompositeOperation = 'source-over';
      d = g.createRadialGradient(f.x, f.y - 20, 0, f.x, f.y - 20, Math.max(L * 0.62, 220));
      d.addColorStop(0, rgb(0.34)); d.addColorStop(0.5, rgb(0.09)); d.addColorStop(1, rgb(0));
      g.fillStyle = d; g.fillRect(0, 0, L, yb + 2);
    }

    // ───── la vague ─────
    const vitesse = () => Math.max(L, H - yb) * 0.95;
    const distance = (s, x, y) => Math.hypot(x - s.x, (y - s.y) / ECRASE);
    function onde(source, force) {
      // une seule vague visible : l'ancienne s'efface vite
      for (const o of ondes) o.fin = Math.min(o.fin, o.age + 0.35);
      ondes.push({ x: source.x, y: source.y, age: 0, fin: DUREE, force: borne(force, 0.15, 1) });
      if (ondes.length > 3) ondes.shift();
    }
    const retard = (source, x, y) => Math.min(1.6, distance(source, x, y) / vitesse());

    function anneau(g, o, gain) {
      const r = o.age * vitesse(), a = o.force * gain * Math.min(1, o.age / 0.08) * Math.pow(Math.max(0, 1 - o.age / o.fin), 1.3);
      if (a <= 0.004 || r < 2) return;
      g.save(); g.beginPath(); g.rect(0, yb, L, H - yb); g.clip(); g.translate(o.x, o.y); g.scale(1, ECRASE);      // sur la table seulement
      for (const [dr, w, k] of [[0, 3, 1], [-9, 8, 0.35], [-24, 16, 0.14], [12, 6, 0.18]]) {
        if (r + dr <= 1) continue;
        g.strokeStyle = 'rgba(255,214,150,' + (a * k).toFixed(3) + ')'; g.lineWidth = w / Math.sqrt(ECRASE);
        g.beginPath(); g.arc(0, 0, r + dr, 0, Math.PI * 2); g.stroke();
      }
      g.restore();
    }

    function image(dt, foyer, flancs) {
      if (!base) return;
      lueur += dt;
      for (const o of ondes) o.age += dt;
      ondes = ondes.filter((o) => o.age < o.fin);
      if (foyer && bois && clef !== foyer.couleur.join()) posee(null, foyer);
      const force = foyer ? foyer.force * (0.9 + 0.06 * Math.sin(lueur * 11.3) + 0.04 * Math.sin(lueur * 23.9)) : 0;
      gf.globalCompositeOperation = 'source-over'; gf.globalAlpha = 1; gf.fillStyle = '#0b0809'; gf.fillRect(0, 0, L, H); gf.drawImage(base, 0, 0);
      if (halo) { gf.globalCompositeOperation = 'lighter'; gf.globalAlpha = borne(0.18 + force * 0.85, 0, 1); gf.drawImage(feu, 0, 0); gf.globalAlpha = 1; }
      gf.globalCompositeOperation = 'source-over'; gf.drawImage(ombres, 0, 0);
      gf.globalCompositeOperation = 'lighter';
      for (const o of ondes) anneau(gf, o, 1.15);
      // à l'arrivée de la vague, la table s'éclaire sous l'instrument
      for (const p of pieces) for (const o of ondes) {
        const t = o.age - distance(o, p.x, p.y) / vitesse();
        if (t < 0 || t > 0.9) continue;
        const a = o.force * 0.55 * Math.min(1, t / 0.08) * (1 - t / 0.9);
        const e = gf.createRadialGradient(0, 0, 0, 0, 0, 1);
        e.addColorStop(0, 'rgba(255,200,120,' + a.toFixed(3) + ')'); e.addColorStop(1, 'rgba(255,200,120,0)');
        gf.save(); gf.translate(p.x, p.y); gf.scale(p.l * 0.66, p.p * 1.5); gf.fillStyle = e; gf.fillRect(-1, -1, 2, 2); gf.restore();
      }
      gf.globalCompositeOperation = 'source-over';
      // par-dessus les instruments : la même lueur les touche, et la vague les traverse à peine
      gv.clearRect(0, 0, L, H);
      if (halo && foyer) {
        const c = foyer.couleur, y = foyer.y;
        const d = gv.createRadialGradient(foyer.x, y, 0, foyer.x, y, Math.max(L * 0.8, H * 0.62));
        const rgb = (k) => 'rgba(' + Math.round(255 * c[0]) + ',' + Math.round(200 * c[1]) + ',' + Math.round(190 * c[2]) + ',' + k.toFixed(3) + ')';
        d.addColorStop(0, rgb(0.05 + 0.12 * force)); d.addColorStop(0.55, rgb(0.02 + 0.06 * force)); d.addColorStop(1, rgb(0));
        gv.fillStyle = d; gv.fillRect(0, yb, L, H - yb);
      }
      // un flanc tourné vers nous prend la lueur renvoyée par la table
      for (const p of flancs || []) {
        const c = foyer ? foyer.couleur : [1, 0.55, 0.25], a = 0.17 + 0.3 * force;
        const e = gv.createRadialGradient(0, 0, 0, 0, 0, 1);
        e.addColorStop(0, 'rgba(' + Math.round(255 * c[0]) + ',' + Math.round(190 * c[1] + 30) + ',' + Math.round(150 * c[2] + 20) + ',' + a.toFixed(3) + ')');
        e.addColorStop(1, 'rgba(0,0,0,0)');
        gv.save(); gv.translate(p.x, p.y - p.p * 0.35); gv.scale(p.l * 0.55, p.l * 0.17); gv.fillStyle = e; gv.fillRect(-1, -1, 2, 2); gv.restore();
      }
      for (const o of ondes) anneau(gv, o, 0.4);
    }

    return {
      peindre, posee, image, onde, retard,
      placerVoile() { scene.appendChild(voile); },
      retirerVoile() { voile.remove(); },
      // la salle telle quelle, pour la photo
      dessinerFond(g, l, h) { g.drawImage(fond, 0, 0, l, h); },
      dessinerVoile(g, l, h) { g.globalCompositeOperation = 'screen'; g.drawImage(voile, 0, 0, l, h); g.globalCompositeOperation = 'source-over'; },
      get ondes() { return ondes.length; },
    };
  };
})();
