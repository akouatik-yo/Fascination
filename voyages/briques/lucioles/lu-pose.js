/* Les lucioles — la longue pose : l'image se dessine sous les yeux, avec les vraies trajectoires. Chaque image rendue est
   recopiée ; on garde la moyenne (la nuit, les lumières qui changent : jamais surexposées) et le plus clair (les traits que
   laissent les points). Le résultat s'affiche, on le garde en PNG. Aucune retouche, rien d'inventé.
   Dans la vallée, le décor est recalculé par tiers d'écran, un par image ; les points, eux, sont posés à chaque image : les
   traits ne perdent rien. La coupe entre les tiers change à chaque tour : aucune couture ne peut s'installer. */
'use strict';
(function () {
  const VS = `void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }`;
  const FS_COPIE = `uniform sampler2D uC; out vec4 o; void main(){ o = texelFetch(uC, ivec2(gl_FragCoord.xy), 0); }`;
  const FS_VUE = `uniform sampler2D uS, uM; out vec4 o;   /* l'alpha de la somme compte les images reçues par chaque point */
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 s = texelFetch(uS, p, 0); vec3 moy = s.rgb/max(s.a, 1.0), haut = texelFetch(uM, p, 0).rgb; vec3 L = vec3(0.3,0.6,0.1);
  float ecart = dot(haut - moy, L);
  o = vec4(mix(moy, haut, smoothstep(0.05, 0.28, ecart)), 1.0);
}`;
  LU.pose = {
    creer(N) {
      const gl = N.gl, P = { copie: LU.programme(gl, VS, FS_COPIE), vue: LU.programme(gl, VS, FS_VUE) };
      let tex = null, W = 0, H = 0, fS = null, fM = null, n = 0, R = null, tour = 0, coupe = 0, coupe2 = 0;
      const neuve = (interne, format, type) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, interne, W, H, 0, format, type, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
      const cadre = (t) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
      const lacher = () => { if (!tex) return; for (const t of tex) gl.deleteTexture(t); gl.deleteFramebuffer(fS); gl.deleteFramebuffer(fM); tex = null; N.jeter(R); R = null; };
      return {
        get images() { return n; },
        get parBandes() { return !!R; },
        /* à la taille actuelle de la toile ; bandes : le décor par tiers (vallée) */
        ouvrir(bandes) {
          lacher(); W = gl.canvas.width; H = gl.canvas.height; n = 0; tour = 0;
          gl.activeTexture(gl.TEXTURE0);
          const f = N.flottant;
          if (bandes && f) R = N.toile(W, H);
          tex = [R ? null : neuve(gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE), neuve(f ? gl.RGBA16F : gl.RGB10_A2, gl.RGBA, f ? gl.HALF_FLOAT : gl.UNSIGNED_INT_2_10_10_10_REV), neuve(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE)];
          fS = cadre(tex[1]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          fM = cadre(tex[2]); gl.clear(gl.COLOR_BUFFER_BIT);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        },
        /* juste après le rendu du lieu, dans la même tâche */
        prendre() {
          if (!tex || W !== gl.canvas.width || H !== gl.canvas.height) return false;
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[0]); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, W, H);
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
          gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, W, H); gl.useProgram(P.copie.p); gl.uniform1i(P.copie.u.uC, 0);
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
          /* sans tampon flottant, la somme déborderait : la première image seule sert de fond */
          if (N.flottant || n === 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, fS); gl.drawArrays(gl.TRIANGLES, 0, 3); }
          gl.blendEquation(gl.MAX); gl.bindFramebuffer(gl.FRAMEBUFFER, fM); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.blendEquation(gl.FUNC_ADD);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND);
          n++; return true;
        },
        /* la vallée : un tiers du décor (tout, la première fois), et tous les points */
        prendreBande(scene, t) {
          if (!R) return false;
          let bas = 0, haut = H;
          if (n) { const k = tour % 3; if (!k) { const a = Math.sin(tour * 12.9898) * 43758.5453, b = Math.sin(tour * 78.233) * 43758.5453; coupe = Math.round(H * (0.27 + 0.13 * (a - Math.floor(a)))); coupe2 = Math.round(H * (0.60 + 0.13 * (b - Math.floor(b)))); }
            bas = [0, coupe, coupe2][k]; haut = [coupe, coupe2, H][k] - bas; tour++; }
          N.bande(scene, t, R, bas, haut);
          gl.enable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, bas, W, haut); gl.viewport(0, 0, W, H);
          gl.useProgram(P.copie.p); gl.uniform1i(P.copie.u.uC, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.c);
          gl.blendEquation(gl.MAX); gl.bindFramebuffer(gl.FRAMEBUFFER, fM); gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); gl.bindFramebuffer(gl.FRAMEBUFFER, fS); gl.drawArrays(gl.TRIANGLES, 0, 3); N.pointsPose(scene, t, R, fS, 0);
          gl.disable(gl.SCISSOR_TEST); gl.blendEquation(gl.MAX); N.pointsPose(scene, t, R, fM, 1); gl.blendEquation(gl.FUNC_ADD);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0);
          n++; return true;
        },
        montrer() {
          if (!tex || !n) return;
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
          gl.useProgram(P.vue.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[1]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[2]);
          gl.uniform1i(P.vue.u.uS, 0); gl.uniform1i(P.vue.u.uM, 1);
          gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
        },
        fermer() { lacher(); n = 0; }
      };
    }
  };
})();
