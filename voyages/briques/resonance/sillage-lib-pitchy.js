/* pitchy 4.1.0 (détection de hauteur par la méthode de McLeod, Ian Johnson, licence MIT — voir LICENCE-pitchy-MIT.txt)
   et fft.js (Fedor Indutny, licence MIT — voir LICENCE-fft.js-MIT.txt), extraits du paquet reçu et regroupés en script classique.
   Expose window.Pitchy = { PitchDetector, Autocorrelator }. */
(function () {
  "use strict";
  var uh;
  var wm;
  function Rb() {
    if (wm) {
      return uh;
    }
    wm = 1;
    function i(f) {
      this.size = f | 0;
      if (this.size <= 1 || (this.size & (this.size - 1)) !== 0) {
        throw new Error("FFT size must be a power of two and bigger than 1");
      }
      this._csize = f << 1;
      for (var l = new Array(this.size * 2), s = 0; s < l.length; s += 2) {
        const p = (Math.PI * s) / this.size;
        l[s] = Math.cos(p);
        l[s + 1] = -Math.sin(p);
      }
      this.table = l;
      var m = 0;
      for (var r = 1; this.size > r; r <<= 1) {
        m++;
      }
      this._width = m % 2 === 0 ? m - 1 : m;
      this._bitrev = new Array(1 << this._width);
      for (var b = 0; b < this._bitrev.length; b++) {
        this._bitrev[b] = 0;
        for (var h = 0; h < this._width; h += 2) {
          var v = this._width - h - 2;
          this._bitrev[b] |= ((b >>> h) & 3) << v;
        }
      }
      this._out = null;
      this._data = null;
      this._inv = 0;
    }
    uh = i;
    i.prototype.fromComplexArray = function (l, s) {
      var m = s || new Array(l.length >>> 1);
      for (var r = 0; r < l.length; r += 2) {
        m[r >>> 1] = l[r];
      }
      return m;
    };
    i.prototype.createComplexArray = function () {
      const l = new Array(this._csize);
      for (var s = 0; s < l.length; s++) {
        l[s] = 0;
      }
      return l;
    };
    i.prototype.toComplexArray = function (l, s) {
      for (var m = s || this.createComplexArray(), r = 0; r < m.length; r += 2) {
        m[r] = l[r >>> 1];
        m[r + 1] = 0;
      }
      return m;
    };
    i.prototype.completeSpectrum = function (l) {
      var s = this._csize;
      for (var m = s >>> 1, r = 2; r < m; r += 2) {
        l[s - r] = l[r];
        l[s - r + 1] = -l[r + 1];
      }
    };
    i.prototype.transform = function (l, s) {
      if (l === s) {
        throw new Error("Input and output buffers must be different");
      }
      this._out = l;
      this._data = s;
      this._inv = 0;
      this._transform4();
      this._out = null;
      this._data = null;
    };
    i.prototype.realTransform = function (l, s) {
      if (l === s) {
        throw new Error("Input and output buffers must be different");
      }
      this._out = l;
      this._data = s;
      this._inv = 0;
      this._realTransform4();
      this._out = null;
      this._data = null;
    };
    i.prototype.inverseTransform = function (l, s) {
      if (l === s) {
        throw new Error("Input and output buffers must be different");
      }
      this._out = l;
      this._data = s;
      this._inv = 1;
      this._transform4();
      for (var m = 0; m < l.length; m++) {
        l[m] /= this.size;
      }
      this._out = null;
      this._data = null;
    };
    i.prototype._transform4 = function () {
      var l = this._out;
      var s = this._csize;
      var m = this._width;
      var r = 1 << m;
      var b = (s / r) << 1;
      var h;
      var v;
      var p = this._bitrev;
      if (b === 4) {
        h = 0;
        v = 0;
        for (; h < s; h += b, v++) {
          const E = p[v];
          this._singleTransform2(h, E, r);
        }
      } else {
        h = 0;
        v = 0;
        for (; h < s; h += b, v++) {
          const E = p[v];
          this._singleTransform4(h, E, r);
        }
      }
      var A = this._inv ? -1 : 1;
      var u = this.table;
      for (r >>= 2; r >= 2; r >>= 2) {
        b = (s / r) << 1;
        var c = b >>> 2;
        for (h = 0; h < s; h += b) {
          for (var o = h + c, g = h, y = 0; g < o; g += 2, y += r) {
            const E = g;
            const N = E + c;
            const L = N + c;
            const M = L + c;
            const D = l[E];
            const O = l[E + 1];
            const R = l[N];
            const _ = l[N + 1];
            const P = l[L];
            const B = l[L + 1];
            const W = l[M];
            const j = l[M + 1];
            const F = D;
            const q = O;
            const w = u[y];
            const C = A * u[y + 1];
            const S = R * w - _ * C;
            const U = R * C + _ * w;
            const k = u[y * 2];
            const G = A * u[y * 2 + 1];
            const X = P * k - B * G;
            const H = P * G + B * k;
            const Y = u[y * 3];
            const K = A * u[y * 3 + 1];
            const Z = W * Y - j * K;
            const J = W * K + j * Y;
            const oe = F + X;
            const te = q + H;
            const de = F - X;
            const Se = q - H;
            const Ae = S + Z;
            const Te = U + J;
            const re = A * (S - Z);
            const ue = A * (U - J);
            const Oe = oe + Ae;
            const Ue = te + Te;
            const Xe = oe - Ae;
            const Ie = te - Te;
            const qe = de + ue;
            const Ge = Se - re;
            const tt = de - ue;
            const mt = Se + re;
            l[E] = Oe;
            l[E + 1] = Ue;
            l[N] = qe;
            l[N + 1] = Ge;
            l[L] = Xe;
            l[L + 1] = Ie;
            l[M] = tt;
            l[M + 1] = mt;
          }
        }
      }
    };
    i.prototype._singleTransform2 = function (l, s, m) {
      const r = this._out;
      const b = this._data;
      const h = b[s];
      const v = b[s + 1];
      const p = b[s + m];
      const A = b[s + m + 1];
      const u = h + p;
      const c = v + A;
      const o = h - p;
      const g = v - A;
      r[l] = u;
      r[l + 1] = c;
      r[l + 2] = o;
      r[l + 3] = g;
    };
    i.prototype._singleTransform4 = function (l, s, m) {
      const r = this._out;
      const b = this._data;
      const h = this._inv ? -1 : 1;
      const v = m * 2;
      const p = m * 3;
      const A = b[s];
      const u = b[s + 1];
      const c = b[s + m];
      const o = b[s + m + 1];
      const g = b[s + v];
      const y = b[s + v + 1];
      const E = b[s + p];
      const N = b[s + p + 1];
      const L = A + g;
      const M = u + y;
      const D = A - g;
      const O = u - y;
      const R = c + E;
      const _ = o + N;
      const P = h * (c - E);
      const B = h * (o - N);
      const W = L + R;
      const j = M + _;
      const F = D + B;
      const q = O - P;
      const w = L - R;
      const C = M - _;
      const S = D - B;
      const U = O + P;
      r[l] = W;
      r[l + 1] = j;
      r[l + 2] = F;
      r[l + 3] = q;
      r[l + 4] = w;
      r[l + 5] = C;
      r[l + 6] = S;
      r[l + 7] = U;
    };
    i.prototype._realTransform4 = function () {
      var l = this._out;
      var s = this._csize;
      var m = this._width;
      var r = 1 << m;
      var b = (s / r) << 1;
      var h;
      var v;
      var p = this._bitrev;
      if (b === 4) {
        h = 0;
        v = 0;
        for (; h < s; h += b, v++) {
          const Be = p[v];
          this._singleRealTransform2(h, Be >>> 1, r >>> 1);
        }
      } else {
        h = 0;
        v = 0;
        for (; h < s; h += b, v++) {
          const Be = p[v];
          this._singleRealTransform4(h, Be >>> 1, r >>> 1);
        }
      }
      var A = this._inv ? -1 : 1;
      var u = this.table;
      for (r >>= 2; r >= 2; r >>= 2) {
        b = (s / r) << 1;
        var c = b >>> 1;
        var o = c >>> 1;
        var g = o >>> 1;
        for (h = 0; h < s; h += b) {
          for (var y = 0, E = 0; y <= g; y += 2, E += r) {
            var N = h + y;
            var L = N + o;
            var M = L + o;
            var D = M + o;
            var O = l[N];
            var R = l[N + 1];
            var _ = l[L];
            var P = l[L + 1];
            var B = l[M];
            var W = l[M + 1];
            var j = l[D];
            var F = l[D + 1];
            var q = O;
            var w = R;
            var C = u[E];
            var S = A * u[E + 1];
            var U = _ * C - P * S;
            var k = _ * S + P * C;
            var G = u[E * 2];
            var X = A * u[E * 2 + 1];
            var H = B * G - W * X;
            var Y = B * X + W * G;
            var K = u[E * 3];
            var Z = A * u[E * 3 + 1];
            var J = j * K - F * Z;
            var oe = j * Z + F * K;
            var te = q + H;
            var de = w + Y;
            var Se = q - H;
            var Ae = w - Y;
            var Te = U + J;
            var re = k + oe;
            var ue = A * (U - J);
            var Oe = A * (k - oe);
            var Ue = te + Te;
            var Xe = de + re;
            var Ie = Se + Oe;
            var qe = Ae - ue;
            l[N] = Ue;
            l[N + 1] = Xe;
            l[L] = Ie;
            l[L + 1] = qe;
            if (y === 0) {
              var Ge = te - Te;
              var tt = de - re;
              l[M] = Ge;
              l[M + 1] = tt;
              continue;
            }
            if (y !== g) {
              var mt = Se;
              var vt = -Ae;
              var Mt = te;
              var je = -de;
              var Ht = -A * Oe;
              var Rt = -A * ue;
              var Ft = -A * re;
              var Re = -A * Te;
              var Ce = mt + Ht;
              var ct = vt + Rt;
              var $e = Mt + Re;
              var ht = je - Ft;
              var Ke = h + o - y;
              var Ve = h + c - y;
              l[Ke] = Ce;
              l[Ke + 1] = ct;
              l[Ve] = $e;
              l[Ve + 1] = ht;
            }
          }
        }
      }
    };
    i.prototype._singleRealTransform2 = function (l, s, m) {
      const r = this._out;
      const b = this._data;
      const h = b[s];
      const v = b[s + m];
      const p = h + v;
      const A = h - v;
      r[l] = p;
      r[l + 1] = 0;
      r[l + 2] = A;
      r[l + 3] = 0;
    };
    i.prototype._singleRealTransform4 = function (l, s, m) {
      const r = this._out;
      const b = this._data;
      const h = this._inv ? -1 : 1;
      const v = m * 2;
      const p = m * 3;
      const A = b[s];
      const u = b[s + m];
      const c = b[s + v];
      const o = b[s + p];
      const g = A + c;
      const y = A - c;
      const E = u + o;
      const N = h * (u - o);
      const L = g + E;
      const M = y;
      const D = -N;
      const O = g - E;
      const R = y;
      const _ = N;
      r[l] = L;
      r[l + 1] = 0;
      r[l + 2] = M;
      r[l + 3] = D;
      r[l + 4] = O;
      r[l + 5] = 0;
      r[l + 6] = R;
      r[l + 7] = _;
    };
    return uh;
  }
  var Mb = Rb();
  const Sb = Mb;
  class Autocorrelator {
    _inputLength;
    _fft;
    _bufferSupplier;
    _paddedInputBuffer;
    _transformBuffer;
    _inverseBuffer;
    static forFloat32Array(f) {
      return new Autocorrelator(f, (l) => new Float32Array(l));
    }
    static forFloat64Array(f) {
      return new Autocorrelator(f, (l) => new Float64Array(l));
    }
    static forNumberArray(f) {
      return new Autocorrelator(f, (l) => Array(l));
    }
    constructor(f, l) {
      if (f < 1) {
        throw new Error("Input length must be at least one");
      }
      this._inputLength = f;
      this._fft = new Sb(wb(f * 2));
      this._bufferSupplier = l;
      this._paddedInputBuffer = this._bufferSupplier(this._fft.size);
      this._transformBuffer = this._bufferSupplier(this._fft.size * 2);
      this._inverseBuffer = this._bufferSupplier(this._fft.size * 2);
    }
    get inputLength() {
      return this._inputLength;
    }
    autocorrelate(f, l = this._bufferSupplier(f.length)) {
      if (f.length !== this._inputLength) {
        throw new Error(`Input must have length ${this._inputLength} but had length ${f.length}`);
      }
      for (let m = 0; m < f.length; m++) {
        this._paddedInputBuffer[m] = f[m];
      }
      for (let m = f.length; m < this._paddedInputBuffer.length; m++) {
        this._paddedInputBuffer[m] = 0;
      }
      this._fft.realTransform(this._transformBuffer, this._paddedInputBuffer);
      this._fft.completeSpectrum(this._transformBuffer);
      const s = this._transformBuffer;
      for (let m = 0; m < s.length; m += 2) {
        s[m] = s[m] * s[m] + s[m + 1] * s[m + 1];
        s[m + 1] = 0;
      }
      this._fft.inverseTransform(this._inverseBuffer, this._transformBuffer);
      for (let m = 0; m < f.length; m++) {
        l[m] = this._inverseBuffer[m * 2];
      }
      return l;
    }
  }
  function Ob(i) {
    const f = [];
    let l = false;
    let s = -Infinity;
    let m = -1;
    for (let r = 1; r < i.length - 1; r++) {
      if (i[r - 1] <= 0 && i[r] > 0) {
        l = true;
        m = r;
        s = i[r];
      } else if (i[r - 1] > 0 && i[r] <= 0) {
        l = false;
        if (m !== -1) {
          f.push(m);
        }
      } else if (l && i[r] > s) {
        s = i[r];
        m = r;
      }
    }
    return f;
  }
  function Nb(i, f) {
    const [l, s, m] = [i - 1, i, i + 1];
    const [r, b, h] = [f[l], f[s], f[m]];
    const v = r / 2 - b + h / 2;
    const p = -(r / 2) * (s + m) + b * (l + m) - (h / 2) * (l + s);
    const A = (r * s * m) / 2 - b * l * m + (h * l * s) / 2;
    const u = -p / (v * 2);
    const c = v * u * u + p * u + A;
    return [u, c];
  }
  class PitchDetector {
    _autocorrelator;
    _nsdfBuffer;
    _clarityThreshold = 0.9;
    _minVolumeAbsolute = 0;
    _maxInputAmplitude = 1;
    static forFloat32Array(f) {
      return new PitchDetector(f, (l) => new Float32Array(l));
    }
    static forFloat64Array(f) {
      return new PitchDetector(f, (l) => new Float64Array(l));
    }
    static forNumberArray(f) {
      return new PitchDetector(f, (l) => Array(l));
    }
    constructor(f, l) {
      this._autocorrelator = new Autocorrelator(f, l);
      this._nsdfBuffer = l(f);
    }
    get inputLength() {
      return this._autocorrelator.inputLength;
    }
    set clarityThreshold(f) {
      if (!Number.isFinite(f) || f <= 0 || f > 1) {
        throw new Error("clarityThreshold must be a number in the range (0, 1]");
      }
      this._clarityThreshold = f;
    }
    set minVolumeAbsolute(f) {
      if (!Number.isFinite(f) || f < 0 || f > this._maxInputAmplitude) {
        throw new Error(`minVolumeAbsolute must be a number in the range [0, ${this._maxInputAmplitude}]`);
      }
      this._minVolumeAbsolute = f;
    }
    set minVolumeDecibels(f) {
      if (!Number.isFinite(f) || f > 0) {
        throw new Error("minVolumeDecibels must be a number <= 0");
      }
      this._minVolumeAbsolute = this._maxInputAmplitude * 10 ** (f / 10);
    }
    set maxInputAmplitude(f) {
      if (!Number.isFinite(f) || f <= 0) {
        throw new Error("maxInputAmplitude must be a number > 0");
      }
      this._maxInputAmplitude = f;
    }
    findPitch(f, l) {
      if (this._belowMinimumVolume(f)) {
        return [0, 0];
      }
      this._nsdf(f);
      const s = Ob(this._nsdfBuffer);
      if (s.length === 0) {
        return [0, 0];
      }
      const m = Math.max(...s.map((v) => this._nsdfBuffer[v]));
      const r = s.find((v) => this._nsdfBuffer[v] >= this._clarityThreshold * m);
      const [b, h] = Nb(r, this._nsdfBuffer);
      return [l / b, Math.min(h, 1)];
    }
    _belowMinimumVolume(f) {
      if (this._minVolumeAbsolute === 0) {
        return false;
      }
      let l = 0;
      for (let s = 0; s < f.length; s++) {
        l += f[s] ** 2;
      }
      return Math.sqrt(l / f.length) < this._minVolumeAbsolute;
    }
    _nsdf(f) {
      this._autocorrelator.autocorrelate(f, this._nsdfBuffer);
      let l = this._nsdfBuffer[0] * 2;
      let s;
      for (s = 0; s < this._nsdfBuffer.length && l > 0; s++) {
        this._nsdfBuffer[s] = (this._nsdfBuffer[s] * 2) / l;
        l -= f[s] ** 2 + f[f.length - s - 1] ** 2;
      }
      for (; s < this._nsdfBuffer.length; s++) {
        this._nsdfBuffer[s] = 0;
      }
    }
  }
  function wb(i) {
    i--;
    i |= i >> 1;
    i |= i >> 2;
    i |= i >> 4;
    i |= i >> 8;
    i |= i >> 16;
    i++;
    return i;
  }
  window.Pitchy = { PitchDetector, Autocorrelator };
})();
