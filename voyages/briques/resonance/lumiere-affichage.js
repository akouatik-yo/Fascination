/* Lumière — Affichage de la scène dans l'interface : Worker, repli, volumétrique.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('affichage', function (interne) {
const { Production } = interne.rendu;
const images_donnees = interne.donnees.images;
const traces = interne.donnees.traces;
const { WebGLStageRenderer } = interne.volume;

const { piloteWorker } = interne.rendu;

// ---------------------------------------------------------------------------
// src/lib/display (d'origine) — affichage : Worker OffscreenCanvas, repli Canvas 2D, mode volumétrique
// ---------------------------------------------------------------------------
// Décors (un seul exemplaire des images, dans lumiere-images.js) : fond et masque de chaque salle.
const images = [images_donnees.concert, images_donnees.concertMasque, images_donnees.club, images_donnees.clubMasque].map((url) => {
    const img = new Image();
    img.src = url;
    return img;
});
// Pas de file d'attente d'images : le moteur reprend l'état le plus récent après chaque accusé de réception.

// Groupes rejoués dans le Worker de rendu (voir lumiere-socle.js).
const GROUPES_WORKER = ['bibliotheques', 'lasers', 'modele', 'moteurV1', 'rendu'];
function display(holder, gpu) {
    if (gpu) {
        const cv = document.createElement('canvas');
        holder.replaceChildren(cv);
        try {
            const gl = new WebGLStageRenderer(cv);
            const observer = new ResizeObserver(() => gl.resize());
            observer.observe(holder);
            holder.dataset.engine = "webgl";
            return { busy: false, assetsReady: true, render(t, frame) { gl.render(t, frame.gpu, frame.rigs, { ...frame.env, cameraAngle: "face" }); }, close() { observer.disconnect(); gl.dispose(); holder.replaceChildren(); } };
        }
        catch {
            holder.replaceChildren();
            holder.dataset.fallback = "2d";
        }
    }
    let worker, local, stopped = false, busy = true, frames = 0;
    let start = performance.now(), timeout = 0;
    const attach = () => {
        const el = document.createElement('canvas');
        el.setAttribute('aria-label', 'Projection de la scène en temps réel');
        holder.replaceChildren(el);
        return el;
    };
    const painted = () => {
        busy = false;
        clearTimeout(timeout);
        frames++;
        const now = performance.now();
        if (now - start > 1200) {
            holder.dataset.fps = ((frames * 1000) / (now - start)).toFixed(1);
            frames = 0;
            start = now;
        }
    };
    function fallback() {
        if (local || stopped)
            return;
        worker?.terminate();
        worker = undefined;
        clearTimeout(timeout);
        holder.dataset.engine = 'canvas';
        local = new Production(attach(), { concert: images.slice(0, 2), club: images.slice(2) });
        busy = false;
    }
    async function open() {
        if (!window.OffscreenCanvas ||
            !window.Worker ||
            !window.createImageBitmap ||
            !HTMLCanvasElement.prototype.transferControlToOffscreen) {
            fallback();
            return;
        }
        try {
            await Promise.all(images.map((img) => img.decode()));
            if (stopped)
                return;
            const bitmaps = await Promise.all(images.map((img) => createImageBitmap(img)));
            if (stopped) {
                bitmaps.forEach((img) => img.close());
                return;
            }
            worker = window.Lumiere.creerWorker(GROUPES_WORKER, piloteWorker);
            const canvas = attach().transferControlToOffscreen();
            worker.onerror = fallback;
            worker.onmessage = painted;
            worker.postMessage({ canvas, atlas: { emoji: traces.emoji, alphabet: traces.alphabet }, plates: { concert: bitmaps.slice(0, 2), club: bitmaps.slice(2) } }, [
                canvas,
                ...bitmaps,
            ]);
            holder.dataset.engine = 'offscreen';
            busy = false;
        }
        catch {
            fallback();
        }
    }
    void open();
    return {
        get busy() {
            return busy;
        },
        get assetsReady() {
            return local?.assetsReady ?? true;
        },
        render(t, frame) {
            if (worker) {
                busy = true;
                worker.postMessage({ t, frame });
                timeout = window.setTimeout(fallback, 3500);
            }
            else if (local) {
                local.render(t, frame);
                painted();
            }
        },
        close() {
            stopped = true;
            clearTimeout(timeout);
            worker?.terminate();
            holder.replaceChildren();
        },
    };
}

return {
  display,
};
});
