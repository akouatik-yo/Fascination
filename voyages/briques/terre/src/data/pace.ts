/** Préparation par petits morceaux : entre deux, le navigateur dessine, répond au doigt et laisse vivre la page qui nous contient. */
import * as THREE from "three";

const canal = new MessageChannel();
const file: (() => void)[] = [];
canal.port1.onmessage = () => file.shift()?.();
let depuis = performance.now();

/** Rend la main si l'on travaille depuis plus de 6 ms. */
export async function pause(force = false) {
  if (!force && performance.now() - depuis < 6) return;
  await new Promise<void>((ok) => {
    file.push(ok);
    canal.port2.postMessage(0);
  });
  depuis = performance.now();
}

/** Attend, sans bloquer, que la carte graphique ait digéré ce qu'on lui a donné : la suite ne fait jamais la queue. */
export async function drain(r: THREE.WebGLRenderer) {
  const gl = r.getContext() as WebGL2RenderingContext;
  const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!f) return;
  gl.flush();
  for (let k = 0; k < 300; k++) {
    await new Promise((ok) => setTimeout(ok, 4));
    if (gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.SIGNALED) break;
  }
  gl.deleteSync(f);
  depuis = performance.now();
}

/** Textures en couches, réservées vides dans la carte graphique puis remplies bande par bande, sans copie intermédiaire. */
export class LayerLoader {
  private r: THREE.WebGLRenderer;
  private turn: Promise<void> = Promise.resolve();
  constructor(r: THREE.WebGLRenderer) {
    this.r = r;
  }

  open(size: number, depth: number, kind: "rgba" | "half", aniso = 1) {
    const t = new THREE.DataArrayTexture(null, size, size, depth);
    if (kind === "half") {
      t.format = THREE.RedFormat;
      t.type = THREE.HalfFloatType;
      t.internalFormat = "R16F";
    }
    t.magFilter = THREE.LinearFilter;
    // sans rendu des demi-flottants, la carte ne sait pas réduire le relief : on s'en tient à la pleine finesse
    const x = this.r.extensions;
    const reduce = kind !== "half" || x.has("EXT_color_buffer_float") || x.has("EXT_color_buffer_half_float");
    t.minFilter = reduce ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.generateMipmaps = false; // demandés dans `close`, une fois les couches posées
    if (reduce) t.mipmaps = new Array(Math.floor(Math.log2(size)) + 1); // la place des niveaux réduits
    t.anisotropy = aniso;
    t.unpackAlignment = kind === "half" ? 2 : 4;
    t.source.dataReady = false;
    return t;
  }

  private bind(t: THREE.DataArrayTexture) {
    const gl = this.r.getContext() as WebGL2RenderingContext;
    this.r.state.activeTexture(gl.TEXTURE0);
    this.r.state.bindTexture(gl.TEXTURE_2D_ARRAY, (this.r.properties.get(t) as { __webglTexture: WebGLTexture }).__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, t.unpackAlignment);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    return gl;
  }

  /** Une couche, par bandes d'environ un mégaoctet. Les couches se suivent, jamais deux à la fois. */
  fill(t: THREE.DataArrayTexture, layer: number, data: Uint8Array | Uint16Array) {
    const work = async () => {
      if (!t.userData.open) {
        t.userData.open = true;
        t.needsUpdate = true;
        this.r.initTexture(t);
        await drain(this.r);
      }
      const n = t.image.width;
      const half = t.type === THREE.HalfFloatType;
      const row = half ? n : n * 4;
      const rows = Math.max(1, Math.floor(1048576 / (row * data.BYTES_PER_ELEMENT)));
      for (let y = 0; y < n; y += rows) {
        const h = Math.min(rows, n - y);
        const gl = this.bind(t);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, y, layer, n, h, 1, half ? gl.RED : gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, data.subarray(y * row, (y + h) * row));
        await pause();
      }
      await drain(this.r);
    };
    return (this.turn = this.turn.then(work));
  }

  /** Toutes les couches sont là : niveaux réduits. */
  async close(t: THREE.DataArrayTexture) {
    await this.turn;
    if (t.minFilter !== THREE.LinearFilter) {
      const gl = this.bind(t);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }
    await drain(this.r);
  }
}
