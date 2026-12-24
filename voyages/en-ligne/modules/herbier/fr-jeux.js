/* L'Herbier de l'infini — fr-jeux.js : les petits jeux du naturaliste (facultatifs).
   « La branche qui manque » : une composition précise de la fougère est cachée ; la retrouver sur la plante voisine.
   « Le spécimen sans étiquette » : retrouver, sur la carte de Mandelbrot, le nombre d'un ensemble de Julia. */
(function (g) {
  'use strict';
  const H = g.HERB;
  const trouvailles = () => H.stock.lire('trouvailles', 0);
  const gagner = () => H.stock.ecrire('trouvailles', trouvailles() + 1);

  function monter(ctx) {
    const boite = H.h('div', { class: 'jeu' });
    ctx.scene.append(boite);
    ctx.scene.classList.add('table');
    let minuteur = 0;

    function accueil() {
      boite.textContent = '';
      boite.append(H.h('h2', null, 'Les petits jeux du naturaliste'),
        ctx.cartes([
          { titre: 'La branche qui manque', note: 'Une règle cachée, à reconnaître sur la plante voisine', choisir: branche },
          { titre: 'Le spécimen sans étiquette', note: 'D’où vient cet ensemble de Julia ?', choisir: etiquette }
        ]),
        H.h('p', { class: 'petit' }, trouvailles() ? trouvailles() + ' découverte(s) notée(s) dans ton carnet.' : 'Rien à perdre : on observe.'));
      ctx.note('');
    }

    /* ---------- la branche ---------- */
    function branche() {
      boite.textContent = '';
      const adresses = ['32', '43', '23', '24', '34', '42', '323', '224'];
      const secret = adresses[(Math.random() * adresses.length) | 0];
      const l = Math.max(130, Math.min(300, (ctx.scene.clientWidth - 36) / 2)), Ht = Math.round(Math.min(l * 2.1, ctx.scene.clientHeight - 190));
      const k = Math.min(2, g.devicePixelRatio || 1);
      const toile = () => H.h('canvas', { width: Math.round(l * k), height: Math.round(Ht * k), style: 'width:' + l + 'px;height:' + Ht + 'px' });
      const gauche = toile(), droite = toile();
      const base = H.fougere.etatDe(0), voisine = H.fougere.etatDe(1);
      H.fougere.peindre(Object.assign(H.copie(base), { adresse: secret, masquer: false }), gauche, { recadrer: true });
      /* à gauche, les descendants de l'adresse secrète sont retirés ; à droite, la voisine est entière */
      H.fougere.peindre(Object.assign(H.copie(base), { adresse: secret, masquer: false }), gauche);
      cacher(gauche, base, secret);
      const montree = H.fougere.peindre(voisine, droite, { recadrer: true });
      const reponse = H.h('p', { class: 'verdict' }, 'Il manque un morceau à gauche. Touche, à droite, le morceau qui obéit à la même règle.');
      boite.append(H.h('div', { class: 'duo' }, H.h('figure', null, gauche, H.h('figcaption', null, 'Il manque une branche')), H.h('figure', null, droite, H.h('figcaption', null, 'La voisine'))), reponse,
        H.h('div', { class: 'rang' }, H.h('button', { onclick: () => reveler(true) }, 'Montre-moi'), H.h('button', { onclick: branche }, 'Une autre'), H.h('button', { onclick: accueil }, 'Retour')));

      /* adresse de chaque pixel de la voisine */
      const codes = new Uint16Array(droite.width * droite.height);
      const nu = new H.Nuage(droite.width, droite.height);
      H.fougere.tirer(H.fougere.depart(voisine.graine), montree, nu, codes, droite.width * droite.height * 6);
      function reveler(abandon) {
        H.fougere.peindre(Object.assign(H.copie(montree), { adresse: secret }), droite);
        H.fougere.peindre(Object.assign(H.copie(base), { adresse: secret }), gauche, { recadrer: true });
        if (abandon) reponse.textContent = 'La voici : ' + nom(secret) + '. Elle brille aux deux endroits : même filiation.';
      }
      droite.addEventListener('pointerup', (e) => {
        const r = droite.getBoundingClientRect();
        const x = ((e.clientX - r.left) * droite.width / r.width) | 0, y = ((e.clientY - r.top) * droite.height / r.height) | 0;
        /* le doigt couvre plusieurs pixels : on accepte si l'adresse cherchée passe dessous */
        let vu = false, rien = true;
        const R = Math.round(10 * k);
        for (let dy = -R; dy <= R; dy += 2) for (let dx = -R; dx <= R; dx += 2) {
          const qx = x + dx, qy = y + dy;
          if (qx < 0 || qy < 0 || qx >= droite.width || qy >= droite.height || !nu.d[qy * droite.width + qx]) continue;
          rien = false;
          const code = codes[qy * droite.width + qx];
          let a = '';
          for (let i = 0; i < secret.length; i++) a += 1 + ((code >>> (14 - 2 * i)) & 3);
          if (a === secret) vu = true;
        }
        if (rien) return;
        if (vu) { gagner(); reveler(false); reponse.textContent = 'Oui. C’est ' + nom(secret) + ' : la même règle, sur une autre plante.'; ctx.son('gagne'); }
        else { reponse.textContent = 'Pas celle-là. Regarde de quel côté et à quelle hauteur manque le morceau.'; ctx.son('geste', 1); }
      });
      ctx.note('Une « adresse » dit quelles règles se sont enchaînées.');
    }
    const nom = (a) => 'la composition ' + a.split('').map((n) => 'f' + n).join(' ∘ ');
    function cacher(canvas, base, secret) {
      const W = canvas.width, Ht = canvas.height;
      const e = Object.assign(H.copie(base), { adresse: secret, masquer: false });
      e.vue = H.fougere.cadre(e.regles, W, Ht);
      /* les points hors de l'adresse sont dessinés normalement, ceux de l'adresse sont écartés */
      const nu = new H.Nuage(W, Ht), codes = new Uint16Array(W * Ht);
      H.fougere.tirer(H.fougere.depart(e.graine), Object.assign(H.copie(e), { adresse: '' }), nu, codes, W * Ht * 7);
      const trou = new H.Nuage(W, Ht);
      H.fougere.tirer(H.fougere.depart(e.graine), Object.assign(H.copie(e), { masquer: true }), trou, null, W * Ht * 7);
      for (let i = 0; i < nu.d.length; i++) if (trou.d[i] > 0) { nu.d[i] = nu.r[i] = nu.v[i] = nu.b[i] = 0; }
      const c = canvas.getContext('2d'), img = c.createImageData(W, Ht);
      nu.developper(img, { exposition: 1.1 });
      c.putImageData(img, 0, 0);
    }

    /* ---------- l'étiquette perdue ---------- */
    const GRAINES = [
      { nom: 'le lapin', cr: -0.123, ci: 0.745 }, { nom: 'la dendrite', cr: 0, ci: 1 }, { nom: 'la basilique', cr: -1, ci: 0 },
      { nom: 'les spirales', cr: -0.7269, ci: 0.1889 }, { nom: 'le chou-rave', cr: 0.285, ci: 0.01 }, { nom: 'la poussière', cr: -0.8, ci: 0.156 },
      { nom: 'les hippocampes', cr: -0.75, ci: 0.11 }, { nom: 'les éclairs', cr: -0.1, ci: 0.956 }, { nom: 'la fougère de mer', cr: -0.4, ci: 0.6 }, { nom: 'l’antenne', cr: -1.755, ci: 0 }
    ];
    function etiquette() {
      boite.textContent = '';
      const melange = GRAINES.slice().sort(() => Math.random() - 0.5).slice(0, 4);
      const secret = melange[(Math.random() * 4) | 0];
      const k = Math.min(2, g.devicePixelRatio || 1);
      const l = Math.round(Math.max(170, Math.min(360, ctx.scene.clientWidth - 40, (ctx.scene.clientHeight - 190) / 2)));
      const vue = H.h('canvas', { width: l * k, height: l * k, style: 'width:' + l + 'px;height:' + l + 'px' });
      const carte = H.h('canvas', { width: l * k, height: l * k, style: 'width:' + l + 'px;height:' + l + 'px' });
      const teinter = (canvas, moteur, etat) => {
        const m = H.h('canvas', { width: canvas.width, height: canvas.height });
        H.ateliers.trouver(moteur).specimen(etat, m);
        const c = canvas.getContext('2d');
        c.fillStyle = '#10365f'; c.fillRect(0, 0, canvas.width, canvas.height); c.drawImage(m, 0, 0);
      };
      teinter(vue, 'julia', secret);
      teinter(carte, 'mandelbrot', { x: -0.65, y: 0, hauteur: 2.7 });
      const place = (q) => [carte.width / 2 + (q.cr + 0.65) * carte.width / 2.7, carte.height / 2 - q.ci * carte.width / 2.7];
      const c = carte.getContext('2d');
      melange.forEach((q, i) => {
        const [x, y] = place(q);
        c.beginPath(); c.arc(x, y, 13 * k, 0, 7); c.fillStyle = '#f1d28a'; c.fill();
        c.fillStyle = '#10243d'; c.font = 'bold ' + 14 * k + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i + 1, x, y + k);
      });
      const reponse = H.h('p', { class: 'verdict' }, 'Lequel de ces quatre points de la carte dessine ce spécimen ?');
      const choisir = (i) => {
        const q = melange[i];
        if (q === secret) { gagner(); reponse.textContent = 'Oui : c = ' + ecrit(q) + ', ' + q.nom + '.'; ctx.son('gagne'); }
        else { reponse.textContent = 'Ce point-là donne autre chose. Le voici à la place : compare.'; teinter(essai, 'julia', q); essai.hidden = false; ctx.son('geste', 2); }
      };
      const essai = H.h('canvas', { width: l * k, height: l * k, style: 'width:' + Math.round(l / 2) + 'px;height:' + Math.round(l / 2) + 'px', hidden: true });
      const ecrit = (q) => String(q.cr).replace('.', ',') + (q.ci >= 0 ? ' + ' : ' − ') + String(Math.abs(q.ci)).replace('.', ',') + ' i';
      carte.addEventListener('pointerup', (e) => {
        const r = carte.getBoundingClientRect(), x = (e.clientX - r.left) * carte.width / r.width, y = (e.clientY - r.top) * carte.height / r.height;
        let mieux = -1, d = 30 * k;
        melange.forEach((q, i) => { const [a, b] = place(q), e2 = Math.hypot(a - x, b - y); if (e2 < d) { d = e2; mieux = i; } });
        if (mieux >= 0) choisir(mieux);
      });
      boite.append(vue, carte, reponse, essai,
        H.h('div', { class: 'rang' }, melange.map((q, i) => H.h('button', { onclick: () => choisir(i) }, String(i + 1))),
          H.h('button', { onclick: () => { reponse.textContent = 'C’était le ' + (melange.indexOf(secret) + 1) + ' : c = ' + ecrit(secret) + '.'; } }, 'La solution'),
          H.h('button', { onclick: etiquette }, 'Un autre'), H.h('button', { onclick: accueil }, 'Retour')));
      ctx.note('Un ensemble de Julia ressemble à la carte autour de son point.');
    }

    ctx.outils([]);
    accueil();
    return { demonter() { clearTimeout(minuteur); ctx.scene.classList.remove('table'); }, etat: () => ({}) };
  }
  H.ateliers.inscrire({ id: 'jeux', nom: 'Les jeux', sous: 'observer', monter });
})(window);
