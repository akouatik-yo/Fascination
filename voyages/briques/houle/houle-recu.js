/* Voyages — briques/houle · HOULE_RECU : le solveur de la côte du module reçu (ShallowWaterSolver), accéléré
 *
 *   HOULE_RECU.accelerer(solveur, { wasm?, repli?, ecumeDeferlement? })  → { coeur, ms }   (sans effet si le module manque)
 *
 * Les tableaux du solveur passent dans la mémoire du noyau (mêmes types : Float64 et Float32), et son pas (_substep)
 * devient : soulèvement du tsunami (JS, inchangé), flux et mise à jour (wasm : r2_flux), terme « houle courte » (JS,
 * méthode du reçu), cibles des éponges (JS : _waveMakerElevation du reçu), écume et éponges (wasm : r2_bords).
 * Tout le reste de la classe (relief, sculpture, bouées, A / B, export) continue d'écrire dans les mêmes tableaux.
 * Les 8 essais du reçu donnent les mêmes valeurs (banc/banc-recu.mjs).
 * ecumeDeferlement (vrai par défaut dans le module) : l'écume ne naît plus que du déferlement (fin de l'écume collée au rivage).
 * Écrit pour Voyages (dépôt GPL-3.0) ; le solveur accéléré est celui du module reçu, repris avec son module.
 */
/* global HOULE_WASM, HOULE_REPLI */
(function (g) {
  'use strict';
  const R = { G: 0, DX: 1, DZ: 2, HALFW: 3, HALFD: 4, ETA0: 5, MANNING: 6, TEMPS: 7, SINA: 8, FORCAGE: 9, HOULE: 10, DECAY: 11, DECAY_SEC: 12, COSA: 13, CELLAREA: 14, ECUME_DEFERLE: 15, GAMMA_I: 16, GAMMA_F: 17 };
  const RS = { VOL: 0, MAXSPD: 1, BREAKE: 2, BREAKCX: 3, SWASHE: 4, SWASHCX: 5, RECE: 6, RECCX: 7, CLIP: 8, FLUXBORD: 9 };

  function instance(o) {
    const w = o.wasm !== undefined ? o.wasm : (typeof HOULE_WASM === 'string' ? HOULE_WASM : null);
    try {
      if (w && typeof WebAssembly === 'object') {
        const bin = typeof atob === 'function' ? atob(w) : Buffer.from(w, 'base64').toString('binary');
        const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        return { X: new WebAssembly.Instance(new WebAssembly.Module(u8), {}).exports, coeur: 'wasm' };
      }
    } catch (e) { /* repli */ }
    const r = o.repli !== undefined ? o.repli : (typeof HOULE_REPLI === 'function' ? HOULE_REPLI : null);
    return r ? { X: r(), coeur: 'js' } : null;
  }

  function accelerer(s, o) {
    o = o || {};
    const I = instance(o);
    if (!I) return { coeur: 'aucun' };
    const X = I.X, nx = s.nx, nz = s.nz, N = s.N;
    if (!X.r2_init(nx, nz)) return { coeur: 'aucun' };
    const buf = X.memory.buffer;
    const f64 = (k, n) => new Float64Array(buf, X.r2_ptr(k), n), f32 = (k, n) => new Float32Array(buf, X.r2_ptr(k), n);
    const noms64 = ['b', 'h', 'hu', 'hv', 'u', 'v', 'eta', 'dh', 'dhu', 'dhv'], noms32 = ['mat', 'wetness', 'foam', 'foamTmp', 'breaking', 'maxEta'];
    noms64.forEach((k, i) => { const v = f64(i, N); v.set(s[k]); s[k] = v; });
    noms32.forEach((k, i) => { const v = f32(10 + i, N); v.set(s[k]); s[k] = v; });
    { const v = f32(16, nx); v.set(s.currentRunup); s.currentRunup = v; }
    const cibleL = f64(17, nx), cibleC = f64(18, nz * 8);
    const P = new Float64Array(buf, X.r2_param_ptr(), 18), S = new Float64Array(buf, X.r2_stat_ptr(), 10);
    P[R.ECUME_DEFERLE] = o.ecumeDeferlement === false ? 0 : 1;
    const GRAV = 9.81;
    let ms = 0;

    s._substep = function (dt) {
      const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
      // 0) soulèvement actif du tsunami : code du reçu, inchangé
      if (this.activeTsunami) tsunami(this, dt);
      if (this.regime === 'short') { this.prevHu.set(this.hu); this.prevHv.set(this.hv); }
      P[R.G] = GRAV; P[R.DX] = this.dx; P[R.DZ] = this.dz; P[R.HALFW] = this.halfW; P[R.HALFD] = this.halfD; P[R.ETA0] = this.eta0;
      P[R.MANNING] = this.manning; P[R.CELLAREA] = this.cellArea;
      S[RS.CLIP] = this.clipCount;
      X.r2_flux(dt);
      this.clipCount = S[RS.CLIP];
      // 4) terme dispersif du reçu (mode « houle courte »)
      if (this.regime === 'short') this._applyShortWaveDispersion(dt);
      // 5-6) écume et éponges ; les cibles viennent du batteur du reçu, appelé dans le même ordre que dans son pas
      P[R.DECAY] = Math.exp(-dt * 0.28); P[R.DECAY_SEC] = Math.exp(-dt * 0.65);
      const hasForcing = this.waveEnabled || this.impulses.length > 0;
      P[R.FORCAGE] = hasForcing ? 1 : 0; P[R.HOULE] = this.waveEnabled ? 1 : 0;
      const ang = (this.waveDirDeg * Math.PI) / 180;
      P[R.SINA] = Math.sin(ang); P[R.COSA] = Math.cos(ang);
      if (hasForcing) for (let i = 0; i < nx; i++) cibleL[i] = this._waveMakerElevation(this.cellToWorldX(i), this.time);
      if (this.waveEnabled) {
        const cRef = Math.sqrt(GRAV * 2.5);
        for (let j = 2; j < nz - 1; j++) {
          const z = this.cellToWorldZ(j), delay = (this.halfD - z) * Math.cos(ang) / cRef;
          for (let k = 0; k < 4; k++) for (let c = 0; c < 2; c++) {
            const i = c === 0 ? k : nx - 1 - k;
            cibleC[j * 8 + c * 4 + k] = this.time > delay ? this._waveMakerElevation(this.cellToWorldX(i), this.time - delay) : 0;
          }
        }
      }
      X.r2_bords(dt);
      this.totalBoundaryFlux += S[RS.FLUXBORD];
      this.time += dt;
      this.currentVolume = S[RS.VOL] * this.cellArea;
      this.maxSpeed = S[RS.MAXSPD];
      const breakE = S[RS.BREAKE], swashE = S[RS.SWASHE], recE = S[RS.RECE];
      this.totalBreakEnergy = breakE;
      this.breakCentroidX = breakE > 1e-4 ? (S[RS.BREAKCX] / breakE) / this.halfW : 0;
      this.swashEnergy = swashE;
      this.swashCentroidX = swashE > 1e-4 ? (S[RS.SWASHCX] / swashE) / this.halfW : 0;
      this.recedePebbleEnergy = recE;
      this.recedeCentroidX = recE > 1e-4 ? (S[RS.RECCX] / recE) / this.halfW : 0;
      if (t0) ms = performance.now() - t0;
    };
    return { coeur: I.coeur, get ms() { return ms; } };
  }

  /* étape 0 du pas du reçu (solver.js, « soulèvement actif de tsunami »), recopiée telle quelle */
  function tsunami(self, dt) {
    const smoothstep = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
    const { nx, nz, b, h } = self;
    const ts = self.activeTsunami;
    ts.elapsed += dt;
    const p = Math.min(1.0, ts.elapsed / ts.duration);
    const factor = smoothstep(0.0, 1.0, p);
    const df = factor - ts.lastFactor;
    ts.lastFactor = factor;
    if (df > 0) {
      for (let j = 0; j < nz; j++) {
        const z = self.cellToWorldZ(j);
        const dz2 = ((z - ts.cz) / ts.rz) ** 2;
        if (dz2 > 9.0) continue;
        for (let i = 0; i < nx; i++) {
          const x = self.cellToWorldX(i);
          const dx2 = ((x - ts.cx) / ts.rx) ** 2;
          if (dx2 > 9.0) continue;
          const idx = j * nx + i;
          let shape = Math.exp(-(dx2 + dz2));
          if (ts.withdraw) { const offset = (z - ts.cz) / ts.rz; shape *= Math.tanh(offset * 1.15) * 1.55; }
          const dB = ts.uplift * shape * df;
          if (h[idx] > 0.4 && b[idx] < -0.5) {
            const newB = Math.max(-3.6, Math.min(-0.45, b[idx] + dB));
            b[idx] = newB;
            self.eta[idx] = newB + h[idx];
          }
        }
      }
    }
    if (p >= 1.0) self.activeTsunami = null;
  }

  g.HOULE_RECU = { accelerer };
  if (typeof module !== 'undefined') module.exports = g.HOULE_RECU;
})(typeof window !== 'undefined' ? window : globalThis);
