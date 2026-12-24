/* Lumière — affichage de la scène dans l'interface : un canevas qui remplit son conteneur (paysage ou portrait),
 * dessiné par le rendu unique (lumiere-rendu.js → volume WebGL2, repli Canvas 2D).
 * L'objet rendu garde l'interface d'origine (busy, assetsReady, render, close) et ajoute `cadre` :
 *   cadre.versScene(u, v) → { x, y } logiques depuis une fraction de l'écran (0–1), cadre.versEcran(x, y) → { u, v }.
 * L'interface s'en sert pour viser et placer les appareils quel que soit le lieu et l'orientation.
 */
Lumiere.definir('affichage', function (interne) {
const { Production } = interne.rendu;

function display(holder) {
    const el = document.createElement('canvas');
    el.setAttribute('aria-label', 'Projection de la scène en temps réel');
    el.style.width = '100%';
    el.style.height = '100%';
    el.style.display = 'block';
    holder.replaceChildren(el);
    holder.dataset.engine = 'volume';
    let production = null, frames = 0, start = performance.now();
    try { production = new Production(el, null); }
    catch (e) { console.warn('Lumière : rendu indisponible', e); }
    if (production && !production.gpu) holder.dataset.engine = 'canvas';
    return {
        busy: false,
        get assetsReady() { return production ? production.assetsReady : true; },
        get cadre() { return production ? production.cadre : null; },
        render(t, frame) {
            if (!production) return;
            production.render(t, frame);
            frames++;
            const now = performance.now();
            if (now - start > 1200) {
                holder.dataset.fps = ((frames * 1000) / (now - start)).toFixed(1);
                frames = 0;
                start = now;
            }
        },
        close() {
            production = null;
            holder.replaceChildren();
        },
    };
}

return {
  display,
};
});
