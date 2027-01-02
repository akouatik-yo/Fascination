/* Voyages — briques/raccord (b) : préparer en cachette, réveiller, endormir (CONTRAT.md).
   RACCORD.vie({ preparer(), reveiller(dormi), endormir(), delai }) → .preparer() · .suivre(voit, dt) → éveillée ? · .etat
   « preparer » peut rendre une promesse ; « dormi » : secondes passées endormie (0 la première fois). Rien ne bloque la pièce. */
(function (racine) {
  'use strict';
  const RACCORD = racine.RACCORD = racine.RACCORD || {};
  RACCORD.vie = (x) => {
    let etat = 'froide', depuis = 0;   // froide → prepare → prete → eveillee ⇄ endormie
    const V = {
      get etat() { return etat; },
      /* à appeler quand la pièce est affichée : attend un creux, puis prépare */
      preparer() {
        if (etat !== 'froide') return;
        etat = 'prepare';
        const faire = () => Promise.resolve().then(x.preparer).then(() => { etat = 'prete'; }).catch((e) => { etat = 'ratee'; console.error(e); });
        setTimeout(() => (racine.requestIdleCallback ? racine.requestIdleCallback(faire, { timeout: 800 }) : faire()), x.delai == null ? 250 : x.delai);
      },
      suivre(voit) {
        if (etat === 'froide') V.preparer();
        if (voit && (etat === 'prete' || etat === 'endormie')) { const dormi = etat === 'endormie' ? (performance.now() - depuis) / 1000 : 0; etat = 'eveillee'; if (x.reveiller) x.reveiller(dormi); }
        else if (!voit && etat === 'eveillee') { etat = 'endormie'; depuis = performance.now(); if (x.endormir) x.endormir(); }
        return etat === 'eveillee';
      },
    };
    return V;
  };
})(typeof window !== 'undefined' ? window : globalThis);
/* compiler sans figer : RACCORD.compiler(gl, vs, fs) → promesse d'un programme ; RACCORD.avecProgramme(gl, p, f) : pendant f, un moteur qui crée un programme reçoit celui-ci, tout fait */
(function (racine) {
  'use strict';
  const RACCORD = racine.RACCORD;
  RACCORD.compiler = async (gl, vs, fs) => {
    const p = gl.createProgram(), par = gl.getExtension('KHR_parallel_shader_compile'), souffle = () => new Promise((ok) => setTimeout(ok, 30));
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s); }
    gl.linkProgram(p); await souffle();
    if (par) while (!gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR)) await souffle();
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('nuanceur : ' + gl.getProgramInfoLog(p));
    return p;
  };
  RACCORD.avecProgramme = (gl, p, f) => {
    const noms = ['createProgram', 'shaderSource', 'compileShader', 'attachShader', 'linkProgram', 'getShaderParameter'];
    gl.createProgram = () => p; for (const n of noms.slice(1, 5)) gl[n] = () => {}; gl.getShaderParameter = () => true;
    try { return f(); } finally { for (const n of noms) delete gl[n]; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
