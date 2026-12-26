import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Les images embarquées quittent le script pour des balises de texte : le navigateur ne lit plus vingt mégaoctets
 * comme du code, et chaque image est rendue à la mémoire dès qu'un travailleur l'a prise (voir `asset`).
 */
const imagesHorsDuScript = (): Plugin => ({
  name: "images-hors-du-script",
  enforce: "post",
  generateBundle(_o, bundle) {
    const page = bundle["index.html"];
    if (page?.type !== "asset") return;
    const blocs: string[] = [];
    const html = String(page.source).replace(/data:image\/webp;base64,([A-Za-z0-9+/=]{2000,})/g, (_m, b64: string) => {
      blocs.push(`<script type="text/plain" id="img-${blocs.length}">${b64}</script>`);
      return `#img-${blocs.length - 1}`;
    });
    page.source = html.replace("</body>", () => blocs.join("\n") + "\n</body>");
  },
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), imagesHorsDuScript()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
