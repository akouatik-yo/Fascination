/* Tonal (danigb, licence MIT — voir LICENCE-tonal-MIT.txt) : extrait des modules note, intervalle, ensemble de hauteurs et gamme,
   extrait du paquet reçu. Expose window.TonalExtrait = { Scale: { get }, Note: { midi } }. */
(function () {
  "use strict";
  function ET(i, f) {
    if (!Array.isArray(f)) {
      return [];
    }
    const l = f.length;
    const s = ((i % l) + l) % l;
    return f.slice(s, l).concat(f.slice(0, s));
  }
  function RT(i) {
    if (Array.isArray(i)) {
      return i.filter((f) => f === 0 || f);
    } else {
      return [];
    }
  }
  function M1(i) {
    return i !== null && typeof i == "object" && "name" in i && typeof i.name == "string";
  }
  function _h(i) {
    return (
      i !== null &&
      typeof i == "object" &&
      "step" in i &&
      typeof i.step == "number" &&
      "alt" in i &&
      typeof i.alt == "number" &&
      !isNaN(i.step) &&
      !isNaN(i.alt)
    );
  }
  const S1 = [0, 2, 4, -1, 1, 3, 5];
  const O1 = S1.map((i) => Math.floor((i * 7) / 12));
  function N1(i) {
    if (!_h(i)) {
      return [NaN];
    }
    const { step: f, alt: l, oct: s, dir: m = 1 } = i;
    const r = S1[f] + l * 7;
    if (s === undefined) {
      return [m * r];
    }
    const b = s - O1[f] - l * 4;
    return [m * r, m * b];
  }
  const MT = [3, 0, 4, 1, 5, 2, 6];
  function ST(i) {
    if (!Array.isArray(i)) {
      return {
        step: NaN,
        alt: NaN,
      };
    }
    const [f, l, s] = i;
    const m = MT[OT(f)];
    const r = Math.floor((f + 1) / 7);
    if (l === undefined) {
      return {
        step: m,
        alt: r,
        dir: s,
      };
    } else {
      return {
        step: m,
        alt: r,
        oct: l + r * 4 + O1[m],
        dir: s,
      };
    }
  }
  function OT(i) {
    const f = (i + 1) % 7;
    if (f < 0) {
      return 7 + f;
    } else {
      return f;
    }
  }
  const km = (i, f) => Array(Math.abs(f) + 1).join(i);
  const Xl = Object.freeze({
    empty: true,
    name: "",
    num: NaN,
    q: "",
    type: "",
    step: NaN,
    alt: NaN,
    dir: NaN,
    simple: NaN,
    semitones: NaN,
    chroma: NaN,
    coord: [],
    oct: NaN,
  });
  const NT = new RegExp("^(?:([-+]?\\d+)(d+|m|M|P|A+)|(A+|P|M|m|d+)([-+]?\\d+)|([-+])(A+|P|M|m|d+)(\\d+))$");
  function wT(i) {
    const f = NT.exec(`${i}`);
    if (f === null) {
      return ["", ""];
    } else if (f[1]) {
      return [f[1], f[2]];
    } else if (f[3]) {
      return [f[4], f[3]];
    } else {
      return [f[5] + f[7], f[6]];
    }
  }
  const Bm = new Map();
  function Kl(i) {
    if (typeof i == "string") {
      return _T(i);
    } else if (_h(i)) {
      return Kl(CT(i));
    } else if (M1(i)) {
      return Kl(i.name);
    } else {
      return Xl;
    }
  }
  function _T(i) {
    let f = Bm.get(i);
    if (!f) {
      f = LT(i);
      if (!f.empty) {
        Bm.set(i, f);
      }
    }
    return f;
  }
  const jm = [0, 2, 4, 5, 7, 9, 11];
  const w1 = "PMMPPMM";
  function LT(i) {
    const f = wT(i);
    if (f[0] === "") {
      return Xl;
    }
    const l = +f[0];
    if (l === 0) {
      return Xl;
    }
    const s = f[1];
    const m = (Math.abs(l) - 1) % 7;
    const r = w1[m];
    if (r === "M" ? s === "P" : s === "M" || s === "m") {
      return Xl;
    }
    const b = r === "M" ? "majorable" : "perfectable";
    const h = "" + l + s;
    const v = l < 0 ? -1 : 1;
    const p = v * (m === 0 && Math.abs(l) > 1 ? 8 : m + 1);
    const A = IT(b, s);
    const u = Math.floor((Math.abs(l) - 1) / 7);
    return {
      empty: false,
      name: h,
      num: l,
      q: s,
      step: m,
      alt: A,
      dir: v,
      type: b,
      simple: p,
      semitones: v * (jm[m] + A + u * 12),
      chroma: (((v * (jm[m] + A)) % 12) + 12) % 12,
      coord: N1({
        step: m,
        alt: A,
        oct: u,
        dir: v,
      }),
      oct: u,
    };
  }
  function IT(i, f) {
    if ((f === "M" && i === "majorable") || (f === "P" && i === "perfectable")) {
      return 0;
    } else if (f === "m" && i === "majorable") {
      return -1;
    } else if (/^A+$/.test(f)) {
      return f.length;
    } else if (/^d+$/.test(f)) {
      return (i === "perfectable" ? f.length : f.length + 1) * -1;
    } else {
      return 0;
    }
  }
  function CT(i) {
    const { step: f, alt: l, oct: s = 0, dir: m } = i;
    if (!m) {
      return "";
    }
    const r = f + 1 + s * 7;
    const b = r === 0 ? f + 1 : r;
    const h = m < 0 ? "-" : "";
    const v = w1[f] === "M" ? "majorable" : "perfectable";
    return h + b + PT(v, l);
  }
  function PT(i, f) {
    if (f === 0) {
      if (i === "majorable") {
        return "M";
      } else {
        return "P";
      }
    } else if (f === -1 && i === "majorable") {
      return "m";
    } else if (f > 0) {
      return km("A", f);
    } else {
      return km("d", i === "perfectable" ? f : f + 1);
    }
  }
  const Fm = (i, f) => Array(Math.abs(f) + 1).join(i);
  const _1 = Object.freeze({
    empty: true,
    name: "",
    letter: "",
    acc: "",
    pc: "",
    step: NaN,
    alt: NaN,
    chroma: NaN,
    height: NaN,
    coord: [],
    midi: null,
    freq: null,
  });
  const Gm = new Map();
  const DT = (i) => "CDEFGAB".charAt(i);
  const UT = (i) => (Number.isInteger(i) ? (i < 0 ? Fm("b", -i) : Fm("#", i)) : "");
  const qT = (i) => (typeof i != "string" ? 0 : i[0] === "b" ? -i.length : i.length);
  function Oi(i) {
    const f = JSON.stringify(i);
    const l = Gm.get(f);
    if (l) {
      return l;
    }
    const s = typeof i == "string" ? jT(i) : _h(i) ? Oi(L1(i)) : M1(i) ? Oi(i.name) : _1;
    if (!s.empty) {
      Gm.set(f, s);
    }
    return s;
  }
  const HT = /^([a-gA-G]?)(#{1,}|b{1,}|x{1,}|)(-?\d+|)\s*(.*)$/;
  function zT(i) {
    const f = HT.exec(i);
    if (f) {
      return [f[1].toUpperCase(), f[2].replace(/x/g, "##"), f[3], f[4]];
    } else {
      return ["", "", "", ""];
    }
  }
  function kT(i) {
    return Oi(ST(i));
  }
  const BT = (i, f) => ((i % f) + f) % f;
  const ph = [0, 2, 4, 5, 7, 9, 11];
  function jT(i) {
    const f = zT(i);
    if (f[0] === "" || f[3] !== "") {
      return _1;
    }
    const l = f[0];
    const s = f[1];
    const m = f[2];
    const r = (l.charCodeAt(0) + 3) % 7;
    const b = qT(s);
    const h = m.length ? Number(m) || 0 : undefined;
    const v = N1({
      step: r,
      alt: b,
      oct: h,
    });
    const p = L1({
      step: r,
      alt: b,
      oct: h,
    });
    const A = l + s;
    const u = (ph[r] + b + 120) % 12;
    const c = h === undefined ? BT(ph[r] + b, 12) - 1188 : ph[r] + b + (h + 1) * 12;
    const o = c >= 0 && c <= 127 ? c : null;
    return {
      empty: false,
      acc: s,
      alt: b,
      chroma: u,
      coord: v,
      freq: h === undefined ? null : Math.pow(2, (c - 69) / 12) * 440,
      height: c,
      letter: l,
      midi: o,
      name: p,
      oct: h,
      pc: A,
      step: r,
    };
  }
  function L1(i) {
    const { step: f, alt: l, oct: s } = i;
    const m = DT(f);
    if (!m) {
      return "";
    }
    const r = m + UT(l);
    if (s || s === 0) {
      return r + s;
    } else {
      return r;
    }
  }
  function FT(i, f) {
    const l = Oi(i);
    const s = Array.isArray(f) ? f : Kl(f).coord;
    if (l.empty || !s || s.length < 2) {
      return "";
    }
    const m = l.coord;
    const r = m.length === 1 ? [m[0] + s[0]] : [m[0] + s[0], m[1] + s[1]];
    return kT(r).name;
  }
  const dr = {
    empty: true,
    name: "",
    setNum: 0,
    chroma: "000000000000",
    normalized: "000000000000",
    intervals: [],
  };
  const I1 = (i) => Number(i).toString(2).padStart(12, "0");
  const GT = (i) => parseInt(i, 2);
  const WT = /^[01]{12}$/;
  function C1(i) {
    return WT.test(i);
  }
  const YT = (i) => Number.isInteger(i) && i >= 0 && i <= 4095;
  const XT = (i) => i && C1(i.chroma);
  const Wm = {
    [dr.chroma]: dr,
  };
  function P1(i) {
    const f = C1(i) ? i : YT(i) ? I1(i) : Array.isArray(i) ? JT(i) : XT(i) ? i.chroma : dr.chroma;
    return (Wm[f] = Wm[f] || $T(f));
  }
  const VT = ["1P", "2m", "2M", "3m", "3M", "4P", "5d", "5P", "6m", "6M", "7m", "7M"];
  function QT(i) {
    const f = [];
    for (let l = 0; l < 12; l++) {
      if (i.charAt(l) === "1") {
        f.push(VT[l]);
      }
    }
    return f;
  }
  function KT(i, f = true) {
    const l = P1(i).chroma.split("");
    return RT(
      l.map((s, m) => {
        const r = ET(m, l);
        if (f && r[0] === "0") {
          return null;
        } else {
          return r.join("");
        }
      }),
    );
  }
  function ZT(i) {
    return ((i << 1) | (i >>> 11)) & 4095;
  }
  function $T(i) {
    const f = GT(i);
    if (f === 0) {
      return dr;
    }
    let l = Infinity;
    let s = f;
    for (let m = 0; m < 12; m++) {
      if (s >= 2048 && s < l) {
        l = s;
      }
      s = ZT(s);
    }
    return {
      empty: false,
      name: "",
      setNum: f,
      chroma: i,
      normalized: I1(l),
      intervals: QT(i),
    };
  }
  function JT(i) {
    if (i.length === 0) {
      return dr.chroma;
    }
    let f;
    const l = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let s = 0; s < i.length; s++) {
      f = Oi(i[s]);
      if (f.empty) {
        f = Kl(i[s]);
      }
      if (!f.empty) {
        l[f.chroma] = 1;
      }
    }
    return l.join("");
  }
  const ey = [
    ["1P 2M 3M 5P 6M", "major pentatonic", "pentatonic"],
    ["1P 2M 3M 4P 5P 6M 7M", "major", "ionian"],
    ["1P 2M 3m 4P 5P 6m 7m", "minor", "aeolian"],
    ["1P 2M 3m 3M 5P 6M", "major blues"],
    ["1P 3m 4P 5d 5P 7m", "minor blues", "blues"],
    ["1P 2M 3m 4P 5P 6M 7M", "melodic minor"],
    ["1P 2M 3m 4P 5P 6m 7M", "harmonic minor"],
    ["1P 2M 3M 4P 5P 6M 7m 7M", "bebop"],
    ["1P 2M 3m 4P 5d 6m 6M 7M", "diminished", "whole-half diminished"],
    ["1P 2M 3m 4P 5P 6M 7m", "dorian"],
    ["1P 2M 3M 4A 5P 6M 7M", "lydian"],
    ["1P 2M 3M 4P 5P 6M 7m", "mixolydian", "dominant"],
    ["1P 2m 3m 4P 5P 6m 7m", "phrygian"],
    ["1P 2m 3m 4P 5d 6m 7m", "locrian"],
    ["1P 3M 4P 5P 7M", "ionian pentatonic"],
    ["1P 3M 4P 5P 7m", "mixolydian pentatonic", "indian"],
    ["1P 2M 4P 5P 6M", "ritusen"],
    ["1P 2M 4P 5P 7m", "egyptian"],
    ["1P 3M 4P 5d 7m", "neapolitan major pentatonic"],
    ["1P 3m 4P 5P 6m", "vietnamese 1"],
    ["1P 2m 3m 5P 6m", "pelog"],
    ["1P 2m 4P 5P 6m", "kumoijoshi"],
    ["1P 2M 3m 5P 6m", "hirajoshi"],
    ["1P 2m 4P 5d 7m", "iwato"],
    ["1P 2m 4P 5P 7m", "in-sen"],
    ["1P 3M 4A 5P 7M", "lydian pentatonic", "chinese"],
    ["1P 3m 4P 6m 7m", "malkos raga"],
    ["1P 3m 4P 5d 7m", "locrian pentatonic", "minor seven flat five pentatonic"],
    ["1P 3m 4P 5P 7m", "minor pentatonic", "vietnamese 2"],
    ["1P 3m 4P 5P 6M", "minor six pentatonic"],
    ["1P 2M 3m 5P 6M", "flat three pentatonic", "kumoi"],
    ["1P 2M 3M 5P 6m", "flat six pentatonic"],
    ["1P 2m 3M 5P 6M", "scriabin"],
    ["1P 3M 5d 6m 7m", "whole tone pentatonic"],
    ["1P 3M 4A 5A 7M", "lydian #5p pentatonic"],
    ["1P 3M 4A 5P 7m", "lydian dominant pentatonic"],
    ["1P 3m 4P 5P 7M", "minor #7m pentatonic"],
    ["1P 3m 4d 5d 7m", "super locrian pentatonic"],
    ["1P 2M 3m 4P 5P 7M", "minor hexatonic"],
    ["1P 2A 3M 5P 5A 7M", "augmented"],
    ["1P 2M 4P 5P 6M 7m", "piongio"],
    ["1P 2m 3M 4A 6M 7m", "prometheus neapolitan"],
    ["1P 2M 3M 4A 6M 7m", "prometheus"],
    ["1P 2m 3M 5d 6m 7m", "mystery #1"],
    ["1P 2m 3M 4P 5A 6M", "six tone symmetric"],
    ["1P 2M 3M 4A 5A 6A", "whole tone", "messiaen's mode #1"],
    ["1P 2m 4P 4A 5P 7M", "messiaen's mode #5"],
    ["1P 2M 3M 4P 5d 6m 7m", "locrian major", "arabian"],
    ["1P 2m 3M 4A 5P 6m 7M", "double harmonic lydian"],
    ["1P 2m 2A 3M 4A 6m 7m", "altered", "super locrian", "diminished whole tone", "pomeroy"],
    ["1P 2M 3m 4P 5d 6m 7m", "locrian #2", "half-diminished", "aeolian b5"],
    ["1P 2M 3M 4P 5P 6m 7m", "mixolydian b6", "melodic minor fifth mode", "hindu"],
    ["1P 2M 3M 4A 5P 6M 7m", "lydian dominant", "lydian b7", "overtone"],
    ["1P 2M 3M 4A 5A 6M 7M", "lydian augmented"],
    ["1P 2m 3m 4P 5P 6M 7m", "dorian b2", "phrygian #6", "melodic minor second mode"],
    ["1P 2m 3m 4d 5d 6m 7d", "ultralocrian", "superlocrian bb7", "superlocrian diminished"],
    ["1P 2m 3m 4P 5d 6M 7m", "locrian 6", "locrian natural 6", "locrian sharp 6"],
    ["1P 2A 3M 4P 5P 5A 7M", "augmented heptatonic"],
    ["1P 2M 3m 4A 5P 6M 7m", "dorian #4", "ukrainian dorian", "romanian minor", "altered dorian"],
    ["1P 2M 3m 4A 5P 6M 7M", "lydian diminished", "lydian b3"],
    ["1P 2M 3M 4A 5A 7m 7M", "leading whole tone", "lydian augmented #6"],
    ["1P 2M 3M 4A 5P 6m 7m", "lydian minor"],
    ["1P 2m 3M 4P 5P 6m 7m", "phrygian dominant", "spanish", "phrygian major", "freygish", "spanish gypsy"],
    ["1P 2m 3m 4P 5P 6m 7M", "neapolitan minor", "balinese"],
    ["1P 2m 3m 4P 5P 6M 7M", "neapolitan major"],
    ["1P 2M 3M 4P 5P 6m 7M", "harmonic major"],
    ["1P 2m 3M 4P 5P 6m 7M", "double harmonic major", "gypsy", "byzantine", "gypsy major"],
    ["1P 2M 3m 4A 5P 6m 7M", "hungarian minor"],
    ["1P 2A 3M 4A 5P 6M 7m", "hungarian major"],
    ["1P 2m 3M 4P 5d 6M 7m", "oriental"],
    ["1P 2m 3m 3M 4A 5P 7m", "flamenco"],
    ["1P 2m 3m 4A 5P 6m 7M", "todi raga"],
    ["1P 2m 3M 4P 5d 6m 7M", "persian"],
    ["1P 2m 3M 5d 6m 7m 7M", "enigmatic"],
    ["1P 2M 3M 4P 5A 6M 7M", "major augmented", "major #5", "ionian augmented", "ionian #5"],
    ["1P 2A 3M 4A 5P 6M 7M", "lydian #9"],
    ["1P 2M 3m 4P 5d 6M 7m", "dorian b5"],
    ["1P 2m 3m 4d 5P 6m 7m", "phrygian b4"],
    ["1P 2m 3M 4P 5P 6M 7m", "mixolydian b2", "mixolydian b9"],
    ["1P 2A 3M 4A 5A 6M 7M", "lydian augmented #2", "lydian #2 #5"],
    ["1P 2m 3m 4P 5d 6m 7d", "locrian bb7"],
    ["1P 2M 3M 4A 5A 6M 7m", "lydian augmented dominant", "lydian #5 b7", "mixolydian #4 #5"],
    ["1P 2M 3m 4d 5d 6m 7m", "locrian #2 b4", "half-diminished b4", "semilocrian b4"],
    ["1P 2m 3d 4d 5d 6m 7m", "altered bb3", "superlocrian bb3"],
    ["1P 2M 3M 4A 5P 6A 7M", "lydian #6"],
    ["1P 2M 3M 4P 5A 6M 7m", "mixolydian augmented", "mixolydian #5"],
    ["1P 2M 3m 4A 5P 6m 7m", "aeolian #4"],
    ["1P 2m 3M 4P 5d 6m 7m", "locrian dominant", "locrian natural 3"],
    ["1P 2A 3M 4P 5P 6M 7M", "ionian #2", "major #2"],
    ["1P 2m 3d 4d 5d 6m 7d", "ultralocrian bb3", "superlocrian bb3 bb7"],
    ["1P 2A 3M 4A 5P 6A 7M", "lydian #2 #6"],
    ["1P 2m 3m 4d 5P 6m 7d", "ultraphrygian", "phrygian b4 bb7"],
    ["1P 2A 3M 4P 5A 6M 7M", "ionian augmented #2", "ionian #2 #5"],
    ["1P 2m 3d 4P 5d 6m 7d", "locrian bb3 bb7"],
    ["1P 2m 2M 4P 4A 5P 6m 7M", "messiaen's mode #4"],
    ["1P 2m 3M 4P 4A 5P 6m 7M", "purvi raga"],
    ["1P 2m 3m 3M 4P 5P 6m 7m", "spanish heptatonic"],
    ["1P 2M 3m 3M 4P 5P 6M 7m", "bebop minor"],
    ["1P 2M 3M 4P 5P 5A 6M 7M", "bebop major"],
    ["1P 2m 3m 4P 5d 5P 6m 7m", "bebop locrian"],
    ["1P 2M 3m 4P 5P 6m 7m 7M", "minor bebop"],
    ["1P 2M 3M 4P 5d 5P 6M 7M", "ichikosucho"],
    ["1P 2M 3m 4P 5P 6m 6M 7M", "minor six diminished"],
    ["1P 2m 3m 3M 4A 5P 6M 7m", "half-whole diminished", "dominant diminished", "messiaen's mode #2"],
    ["1P 3m 3M 4P 5P 6M 7m 7M", "kafi raga"],
    ["1P 2M 3M 4P 4A 5A 6A 7M", "messiaen's mode #6"],
    ["1P 2M 3m 3M 4P 5d 5P 6M 7m", "composite blues"],
    ["1P 2M 3m 3M 4A 5P 6m 7m 7M", "messiaen's mode #3"],
    ["1P 2m 2M 3m 4P 4A 5P 6m 6M 7M", "messiaen's mode #7"],
    ["1P 2m 2M 3m 3M 4P 5d 5P 6m 6M 7m 7M", "chromatic"],
  ];
  const ty = [
    ["1P 2M 3M 4P 5P 6M 7M", "major"],
    ["1P 2M 3m 4P 5P 6M 7M", "melodic minor"],
    ["1P 2M 3m 4P 5P 6m 7M", "harmonic minor"],
    ["1P 2M 3M 4P 5P 6m 7M", "harmonic major"],
    ["1P 2m 3m 4P 5P 6M 7M", "neapolitan major"],
    ["1P 2m 3m 4P 5P 6m 7M", "neapolitan minor"],
    ["1P 2m 3M 4P 5P 6m 7M", "double harmonic major"],
    ["1P 2M 3M 5P 6M", "major pentatonic"],
  ];
  const ay = {
    ...dr,
    intervals: [],
    aliases: [],
    family: "",
    degree: 0,
  };
  const ny = {
    family: "",
    degree: 0,
  };
  const D1 = Object.create(null);
  ty.forEach(([i, f]) => {
    KT(i.split(" ")).forEach((l, s) => {
      D1[l] = {
        family: f,
        degree: s + 1,
      };
    });
  });
  let Ao = Object.create(null);
  function iy(i) {
    return Ao[i] || ay;
  }
  function sy(i, f, l = []) {
    const s = P1(i);
    const m = D1[s.chroma] || ny;
    const r = {
      ...s,
      name: f,
      intervals: i,
      aliases: l,
      ...m,
    };
    Ao[r.name] = r;
    Ao[r.setNum] = r;
    Ao[r.chroma] = r;
    r.aliases.forEach((b) => ry(r, b));
    return r;
  }
  function ry(i, f) {
    Ao[f] = i;
  }
  ey.forEach(([i, f, ...l]) => sy(i.split(" "), f, l));
  const oy = Oi;
  const noteMidi = (i) => oy(i).midi;
  const cy = {
    empty: true,
    name: "",
    type: "",
    tonic: null,
    setNum: NaN,
    chroma: "",
    normalized: "",
    aliases: [],
    notes: [],
    intervals: [],
    family: "",
    degree: 0,
  };
  function uy(i) {
    if (typeof i != "string") {
      return ["", ""];
    }
    const f = i.indexOf(" ");
    const l = Oi(i.substring(0, f));
    if (l.empty) {
      const m = Oi(i);
      if (m.empty) {
        return ["", i.toLowerCase()];
      } else {
        return [m.name, ""];
      }
    }
    const s = i.substring(f + 1).toLowerCase();
    return [l.name, s.length ? s : ""];
  }
  function scaleGet(i) {
    const f = Array.isArray(i) ? i : uy(i);
    const l = Oi(f[0]).name;
    const s = iy(f[1]);
    if (s.empty) {
      return cy;
    }
    const m = s.name;
    const r = l ? s.intervals.map((h) => FT(l, h)) : [];
    const b = l ? l + " " + m : m;
    return {
      ...s,
      name: b,
      type: m,
      tonic: l,
      notes: r,
    };
  }
  window.TonalExtrait = { Scale: { get: scaleGet }, Note: { midi: noteMidi } };
})();
