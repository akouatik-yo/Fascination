/* Lumière — bibliothèques tierces réduites à ce qui sert, et utilitaire de décompression.
 *  - simplex-noise 4.0.3 (MIT) : bruit 3D de la brume ;
 *  - d3-ease 3 (BSD-3-Clause) : courbes des fondus ;
 *  - hershey 2.1.7 (MIT, polices Hershey) : tracés des lettres du laser volumétrique, décodeur adapté au navigateur (atob au lieu de Buffer).
 * Les licences complètes sont dans lumiere-notices.js.
 */
Lumiere.definir('bibliotheques', function (interne) {
// Décompresse une chaîne base64 (gzip par défaut, 'deflate-raw' pour le flux brut) avec DecompressionStream.
async function decompresserBase64(b64, format = 'gzip') {
  const octets = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const flux = new Blob([octets]).stream().pipeThrough(new DecompressionStream(format));
  return new Uint8Array(await new Response(flux).arrayBuffer());
}

var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/hershey/lib/characterNumbers.js
var require_characterNumbers = __commonJS({
  "node_modules/hershey/lib/characterNumbers.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", {
      value: true
    });
    exports["default"] = void 0;
    var _default = {
      "A": 501,
      "B": 502,
      "C": 503,
      "D": 504,
      "E": 505,
      "F": 506,
      "G": 507,
      "H": 508,
      "I": 509,
      "J": 510,
      "K": 511,
      "L": 512,
      "M": 513,
      "N": 514,
      "O": 515,
      "P": 516,
      "Q": 517,
      "R": 518,
      "S": 519,
      "T": 520,
      "U": 521,
      "V": 522,
      "W": 523,
      "X": 524,
      "Y": 525,
      "Z": 526,
      "a": 601,
      "b": 602,
      "c": 603,
      "d": 604,
      "e": 605,
      "f": 606,
      "g": 607,
      "h": 608,
      "i": 609,
      "j": 610,
      "k": 611,
      "l": 612,
      "m": 613,
      "n": 614,
      "o": 615,
      "p": 616,
      "q": 617,
      "r": 618,
      "s": 619,
      "t": 620,
      "u": 621,
      "v": 622,
      "w": 623,
      "x": 624,
      "y": 625,
      "z": 626,
      " ": 699,
      "0": 700,
      "1": 701,
      "2": 702,
      "3": 703,
      "4": 704,
      "5": 705,
      "6": 706,
      "7": 707,
      "8": 708,
      "9": 709,
      ".": 710,
      ",": 711,
      ":": 712,
      ";": 713,
      "!": 714,
      "?": 715,
      '"': 717,
      "\xB0": 718,
      "$": 719,
      "/": 720,
      "(": 721,
      ")": 722,
      "|": 723,
      "-": 724,
      "+": 725,
      "=": 726,
      "'": 731,
      "#": 733,
      "&": 734,
      "\\": 804,
      "_": 999,
      "*": 2219,
      "[": 2223,
      "]": 2224,
      "{": 2225,
      "}": 2226,
      "<": 2241,
      ">": 2242,
      "~": 2246,
      "%": 2271,
      "@": 2273
    };
    exports["default"] = _default;
  }
});

// node_modules/hershey/lib/rowmans.js
var require_rowmans = __commonJS({
  "node_modules/hershey/lib/rowmans.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", {
      value: true
    });
    exports["default"] = void 0;
    var _default = "ICA2OTkgIDFKWgogIDcxNCAgOU1XUkZSVCBSUllRWlJbU1pSWQogIDcxNyAgNkpaTkZOTSBSVkZWTQogIDczMyAxMkhdU0JMYiBSWUJSYiBSTE9aTyBSS1VZVQogIDcxOSAyN0hcUEJQXyBSVEJUXyBSWUlXR1RGUEZNR0tJS0tMTU1OT09VUVdSWFNZVVlYV1pUW1BbTVpLWAogMjI3MSAzMkZeW0ZJWyBSTkZQSFBKT0xNTUtNSUtJSUpHTEZORlBHU0hWSFlHW0YgUldUVVVUV1RZVltYW1paW1hbVllUV1QKICA3MzQgMzVFX1xPXE5bTVpNWU5YUFZVVFhSWlBbTFtKWklZSFdIVUlTSlJRTlJNU0tTSVJHUEZOR01JTUtOTlBRVVhXWllbW1tcWlxZCiAgNzMxICA4TVdSSFFHUkZTR1NJUktRTAogIDcyMSAxMUtZVkJURFJHUEtPUE9UUFlSXVRgVmIKICA3MjIgMTFLWU5CUERSR1RLVVBVVFRZUl1QYE5iCiAyMjE5ICA5SlpSRlJSIFJNSVdPIFJXSU1PCiAgNzI1ICA2RV9SSVJbIFJJUltSCiAgNzExICA5TVdTWlJbUVpSWVNaU1xSXlFfCiAgNzI0ICAzRV9JUltSCiAgNzEwICA2TVdSWVFaUltTWlJZCiAgNzIwICAzR11bQkliCiAgNzAwIDE4SFxRRk5HTEpLT0tSTFdOWlFbU1tWWlhXWVJZT1hKVkdTRlFGCiAgNzAxICA1SFxOSlBJU0ZTWwogIDcwMiAxNUhcTEtMSk1ITkdQRlRGVkdXSFhKWExXTlVRS1tZWwogIDcwMyAxNkhcTUZYRlJOVU5XT1hQWVNZVVhYVlpTW1BbTVpMWUtXCiAgNzA0ICA3SFxVRktUWlQgUlVGVVsKICA3MDUgMThIXFdGTUZMT01OUE1TTVZOWFBZU1lVWFhWWlNbUFtNWkxZS1cKICA3MDYgMjRIXFhJV0dURlJGT0dNSkxPTFRNWE9aUltTW1ZaWFhZVVlUWFFWT1NOUk5PT01RTFQKICA3MDcgIDZIXFlGT1sgUktGWUYKICA3MDggMzBIXFBGTUdMSUxLTU1PTlNPVlBYUllUWVdYWVdaVFtQW01aTFlLV0tUTFJOUFFPVU5XTVhLWElXR1RGUEYKICA3MDkgMjRIXFhNV1BVUlJTUVNOUkxQS01LTExJTkdRRlJGVUdXSVhNWFJXV1VaUltQW01aTFgKICA3MTIgMTJNV1JNUU5ST1NOUk0gUlJZUVpSW1NaUlkKICA3MTMgMTVNV1JNUU5ST1NOUk0gUlNaUltRWlJZU1pTXFJeUV8KIDIyNDEgIDRGXlpJSlJaWwogIDcyNiAgNkVfSU9bTyBSSVVbVQogMjI0MiAgNEZeSklaUkpbCiAgNzE1IDIxSVtMS0xKTUhOR1BGVEZWR1dIWEpYTFdOVk9SUVJUIFJSWVFaUltTWlJZCiAyMjczIDU2RWBXTlZMVEtRS09MTk1NUE1TTlVQVlNWVVVWUyBSUUtPTU5QTlNPVVBWIFJXS1ZTVlVYVlpWXFRdUV1PXExbSllIV0dURlFGTkdMSEpKSUxIT0hSSVVKV0xZTlpRW1RbV1pZWVpYIFJYS1dTV1VYVgogIDUwMSAgOUlbUkZKWyBSUkZaWyBSTVRXVAogIDUwMiAyNEdcS0ZLWyBSS0ZURldHWEhZSllMWE5XT1RQIFJLUFRQV1FYUllUWVdYWVdaVFtLWwogIDUwMyAxOUhdWktZSVdHVUZRRk9HTUlMS0tOS1NMVk1YT1pRW1VbV1pZWFpWCiAgNTA0IDE2R1xLRktbIFJLRlJGVUdXSVhLWU5ZU1hWV1hVWlJbS1sKICA1MDUgMTJIW0xGTFsgUkxGWUYgUkxQVFAgUkxbWVsKICA1MDYgIDlIWkxGTFsgUkxGWUYgUkxQVFAKICA1MDcgMjNIXVpLWUlXR1VGUUZPR01JTEtLTktTTFZNWE9aUVtVW1daWVhaVlpTIFJVU1pTCiAgNTA4ICA5R11LRktbIFJZRllbIFJLUFlQCiAgNTA5ICAzTlZSRlJbCiAgNTEwIDExSlpWRlZWVVlUWlJbUFtOWk1ZTFZMVAogIDUxMSAgOUdcS0ZLWyBSWUZLVCBSUE9ZWwogIDUxMiAgNkhZTEZMWyBSTFtYWwogIDUxMyAxMkZeSkZKWyBSSkZSWyBSWkZSWyBSWkZaWwogIDUxNCAgOUddS0ZLWyBSS0ZZWyBSWUZZWwogIDUxNSAyMkddUEZOR0xJS0tKTkpTS1ZMWE5aUFtUW1ZaWFhZVlpTWk5ZS1hJVkdURlBGCiAgNTE2IDE0R1xLRktbIFJLRlRGV0dYSFlKWU1YT1dQVFFLUQogIDUxNyAyNUddUEZOR0xJS0tKTkpTS1ZMWE5aUFtUW1ZaWFhZVlpTWk5ZS1hJVkdURlBGIFJTV1ldCiAgNTE4IDE3R1xLRktbIFJLRlRGV0dYSFlKWUxYTldPVFBLUCBSUlBZWwogIDUxOSAyMUhcWUlXR1RGUEZNR0tJS0tMTU1OT09VUVdSWFNZVVlYV1pUW1BbTVpLWAogIDUyMCAgNkpaUkZSWyBSS0ZZRgogIDUyMSAxMUddS0ZLVUxYTlpRW1NbVlpYWFlVWUYKICA1MjIgIDZJW0pGUlsgUlpGUlsKICA1MjMgMTJGXkhGTVsgUlJGTVsgUlJGV1sgUlxGV1sKICA1MjQgIDZIXEtGWVsgUllGS1sKICA1MjUgIDdJW0pGUlBSWyBSWkZSUAogIDUyNiAgOUhcWUZLWyBSS0ZZRiBSS1tZWwogMjIyMyAxMktZT0JPYiBSUEJQYiBST0JWQiBST2JWYgogIDgwNCAgM0tZS0ZZXgogMjIyNCAxMktZVEJUYiBSVUJVYiBSTkJVQiBSTmJVYgogMjI2MiAxMUpaUExSSVRMIFJNT1JKV08gUlJKUlsKICA5OTkgIDNKWkpdWl0KICA3MzAgIDhNV1NGUkdRSVFLUkxTS1JKCiAgNjAxIDE4SVxYTVhbIFJYUFZOVE1RTU9OTVBMU0xVTVhPWlFbVFtWWlhYCiAgNjAyIDE4SFtMRkxbIFJMUE5OUE1TTVVOV1BYU1hVV1hVWlNbUFtOWkxYCiAgNjAzIDE1SVtYUFZOVE1RTU9OTVBMU0xVTVhPWlFbVFtWWlhYCiAgNjA0IDE4SVxYRlhbIFJYUFZOVE1RTU9OTVBMU0xVTVhPWlFbVFtWWlhYCiAgNjA1IDE4SVtMU1hTWFFXT1ZOVE1RTU9OTVBMU0xVTVhPWlFbVFtWWlhYCiAgNjA2ICA5TVlXRlVGU0dSSlJbIFJPTVZNCiAgNjA3IDIzSVxYTVhdV2BWYVRiUWJPYSBSWFBWTlRNUU1PTk1QTFNMVU1YT1pRW1RbVlpYWAogIDYwOCAxMUlcTUZNWyBSTVFQTlJNVU1XTlhRWFsKICA2MDkgIDlOVlFGUkdTRlJFUUYgUlJNUlsKICA2MTAgMTJNV1JGU0dURlNFUkYgUlNNU15SYVBiTmIKICA2MTEgIDlJWk1GTVsgUldNTVcgUlFTWFsKICA2MTIgIDNOVlJGUlsKICA2MTMgMTlDYUdNR1sgUkdRSk5MTU9NUU5SUVJbIFJSUVVOV01aTVxOXVFdWwogIDYxNCAxMUlcTU1NWyBSTVFQTlJNVU1XTlhRWFsKICA2MTUgMThJXFFNT05NUExTTFVNWE9aUVtUW1ZaWFhZVVlTWFBWTlRNUU0KICA2MTYgMThIW0xNTGIgUkxQTk5QTVNNVU5XUFhTWFVXWFVaU1tQW05aTFgKICA2MTcgMThJXFhNWGIgUlhQVk5UTVFNT05NUExTTFVNWE9aUVtUW1ZaWFgKICA2MTggIDlLWE9NT1sgUk9TUFBSTlRNV00KICA2MTkgMThKW1hQV05UTVFNTk5NUE5SUFNVVFdVWFdYWFdaVFtRW05aTVgKICA2MjAgIDlNWVJGUldTWlVbV1sgUk9NVk0KICA2MjEgMTFJXE1NTVdOWlBbU1tVWlhXIFJYTVhbCiAgNjIyICA2SlpMTVJbIFJYTVJbCiAgNjIzIDEyR11KTU5bIFJSTU5bIFJSTVZbIFJaTVZbCiAgNjI0ICA2SltNTVhbIFJYTU1bCiAgNjI1IDEwSlpMTVJbIFJYTVJbUF9OYUxiS2IKICA2MjYgIDlKW1hNTVsgUk1NWE0gUk1bWFsKIDIyMjUgNDBLWVRCUkNRRFBGUEhRSlJLU01TT1FRIFJSQ1FFUUdSSVNKVExUTlNQT1JTVFRWVFhTWlJbUV1RX1JhIFJRU1NVU1dSWVFaUFxQXlFgUmFUYgogIDcyMyAgM05WUkJSYgogMjIyNiA0MEtZUEJSQ1NEVEZUSFNKUktRTVFPU1EgUlJDU0VTR1JJUUpQTFBOUVBVUlFUUFZQWFFaUltTXVNfUmEgUlNTUVVRV1JZU1pUXFReU2BSYVBiCiAyMjQ2IDI0Rl5JVUlTSlBMT05PUFBUU1ZUWFRaU1tRIFJJU0pRTFBOUFBRVFRWVVhVWlRbUVtPCiAgNzE4IDE0S1lRRk9HTklOS09NUU5TTlVNVktWSVVHU0ZRRgo=";
    exports["default"] = _default;
  }
});

// node_modules/hershey/lib/index.js
var require_lib = __commonJS({
  "node_modules/hershey/lib/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", {
      value: true
    });
    exports.stringToPaths = exports.parseCharacterDescriptor = void 0;
    var _characterNumbers = _interopRequireDefault(require_characterNumbers());
    var _rowmans = _interopRequireDefault(require_rowmans());
    function _interopRequireDefault(obj) {
      return obj && obj.__esModule ? obj : { "default": obj };
    }
    var parseCharacterDescriptor = function parseCharacterDescriptor2(descriptor) {
      var R = "R".charCodeAt(0);
      var number = parseInt(descriptor.substr(0, 5));
      var left = descriptor[8].charCodeAt(0) - R;
      var right = descriptor[9].charCodeAt(0) - R;
      var numVertices = parseInt(descriptor.substr(5, 3), 10) - 1;
      var currentPath = [];
      var penCommands = [currentPath];
      for (var i = 0; i < numVertices; ++i) {
        var x = descriptor[10 + i * 2].charCodeAt(0) - R;
        var y = descriptor[11 + i * 2].charCodeAt(0) - R;
        if (x === -50 && y === 0) {
          currentPath = [];
          penCommands.push(currentPath);
        } else {
          currentPath.push([x, y]);
        }
      }
      return {
        number,
        left,
        right,
        penCommands
      };
    };
    exports.parseCharacterDescriptor = parseCharacterDescriptor;
    var rowmans = atob(_rowmans["default"]).split("\n").reduce(function(acc, line) {
      if (line.trim().length) {
        var descriptor = parseCharacterDescriptor(line);
        acc[descriptor.number] = descriptor;
      }
      return acc;
    }, {});
    var stringToPaths = function stringToPaths2(string) {
      if (!string.length) {
        return {
          bounds: {
            minX: 0,
            maxX: 0,
            minY: 0,
            maxY: 0
          },
          paths: []
        };
      }
      var characterDescriptors = string.split("").map(function(character) {
        var characterNumber = _characterNumbers["default"][character];
        var descriptor = rowmans[characterNumber];
        if (!descriptor) {
          descriptor = rowmans[_characterNumbers["default"][" "]];
        }
        return descriptor;
      });
      var bounds = characterDescriptors.reduce(function(acc, descriptor) {
        acc.width += descriptor.right - descriptor.left;
        descriptor.penCommands.forEach(function(command) {
          command.forEach(function(point) {
            acc.minY = Math.min(acc.minY, -point[1]);
            acc.maxY = Math.max(acc.maxY, -point[1]);
          });
        });
        return acc;
      }, {
        width: 0,
        minY: Infinity,
        maxY: -Infinity
      });
      bounds.minX = -bounds.width / 2;
      bounds.maxX = bounds.width / 2;
      delete bounds.width;
      var paths = [];
      var currentX = bounds.minX;
      characterDescriptors.forEach(function(descriptor) {
        paths = paths.concat(descriptor.penCommands.map(function(command) {
          return command.map(function(point) {
            return [currentX - descriptor.left + point[0], -point[1]];
          });
        }));
        currentX += descriptor.right - descriptor.left;
      });
      return {
        bounds,
        paths
      };
    };
    exports.stringToPaths = stringToPaths;
  }
});

// node_modules/simplex-noise/dist/esm/simplex-noise.js
var SQRT3 = /* @__PURE__ */ Math.sqrt(3);
var SQRT5 = /* @__PURE__ */ Math.sqrt(5);
var F2 = 0.5 * (SQRT3 - 1);
var G2 = (3 - SQRT3) / 6;
var F3 = 1 / 3;
var G3 = 1 / 6;
var F4 = (SQRT5 - 1) / 4;
var G4 = (5 - SQRT5) / 20;
var fastFloor = (x) => Math.floor(x) | 0;
var grad3 = /* @__PURE__ */ new Float64Array([
  1,
  1,
  0,
  -1,
  1,
  0,
  1,
  -1,
  0,
  -1,
  -1,
  0,
  1,
  0,
  1,
  -1,
  0,
  1,
  1,
  0,
  -1,
  -1,
  0,
  -1,
  0,
  1,
  1,
  0,
  -1,
  1,
  0,
  1,
  -1,
  0,
  -1,
  -1
]);
function createNoise3D(random = Math.random) {
  const perm = buildPermutationTable(random);
  const permGrad3x = new Float64Array(perm).map((v) => grad3[v % 12 * 3]);
  const permGrad3y = new Float64Array(perm).map((v) => grad3[v % 12 * 3 + 1]);
  const permGrad3z = new Float64Array(perm).map((v) => grad3[v % 12 * 3 + 2]);
  return function noise3D(x, y, z) {
    let n0, n1, n2, n3;
    const s = (x + y + z) * F3;
    const i = fastFloor(x + s);
    const j = fastFloor(y + s);
    const k = fastFloor(z + s);
    const t = (i + j + k) * G3;
    const X0 = i - t;
    const Y0 = j - t;
    const Z0 = k - t;
    const x0 = x - X0;
    const y0 = y - Y0;
    const z0 = z - Z0;
    let i1, j1, k1;
    let i2, j2, k2;
    if (x0 >= y0) {
      if (y0 >= z0) {
        i1 = 1;
        j1 = 0;
        k1 = 0;
        i2 = 1;
        j2 = 1;
        k2 = 0;
      } else if (x0 >= z0) {
        i1 = 1;
        j1 = 0;
        k1 = 0;
        i2 = 1;
        j2 = 0;
        k2 = 1;
      } else {
        i1 = 0;
        j1 = 0;
        k1 = 1;
        i2 = 1;
        j2 = 0;
        k2 = 1;
      }
    } else {
      if (y0 < z0) {
        i1 = 0;
        j1 = 0;
        k1 = 1;
        i2 = 0;
        j2 = 1;
        k2 = 1;
      } else if (x0 < z0) {
        i1 = 0;
        j1 = 1;
        k1 = 0;
        i2 = 0;
        j2 = 1;
        k2 = 1;
      } else {
        i1 = 0;
        j1 = 1;
        k1 = 0;
        i2 = 1;
        j2 = 1;
        k2 = 0;
      }
    }
    const x1 = x0 - i1 + G3;
    const y1 = y0 - j1 + G3;
    const z1 = z0 - k1 + G3;
    const x2 = x0 - i2 + 2 * G3;
    const y2 = y0 - j2 + 2 * G3;
    const z2 = z0 - k2 + 2 * G3;
    const x3 = x0 - 1 + 3 * G3;
    const y3 = y0 - 1 + 3 * G3;
    const z3 = z0 - 1 + 3 * G3;
    const ii = i & 255;
    const jj = j & 255;
    const kk = k & 255;
    let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
    if (t0 < 0)
      n0 = 0;
    else {
      const gi0 = ii + perm[jj + perm[kk]];
      t0 *= t0;
      n0 = t0 * t0 * (permGrad3x[gi0] * x0 + permGrad3y[gi0] * y0 + permGrad3z[gi0] * z0);
    }
    let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
    if (t1 < 0)
      n1 = 0;
    else {
      const gi1 = ii + i1 + perm[jj + j1 + perm[kk + k1]];
      t1 *= t1;
      n1 = t1 * t1 * (permGrad3x[gi1] * x1 + permGrad3y[gi1] * y1 + permGrad3z[gi1] * z1);
    }
    let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
    if (t2 < 0)
      n2 = 0;
    else {
      const gi2 = ii + i2 + perm[jj + j2 + perm[kk + k2]];
      t2 *= t2;
      n2 = t2 * t2 * (permGrad3x[gi2] * x2 + permGrad3y[gi2] * y2 + permGrad3z[gi2] * z2);
    }
    let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
    if (t3 < 0)
      n3 = 0;
    else {
      const gi3 = ii + 1 + perm[jj + 1 + perm[kk + 1]];
      t3 *= t3;
      n3 = t3 * t3 * (permGrad3x[gi3] * x3 + permGrad3y[gi3] * y3 + permGrad3z[gi3] * z3);
    }
    return 32 * (n0 + n1 + n2 + n3);
  };
}
function buildPermutationTable(random) {
  const tableSize = 512;
  const p = new Uint8Array(tableSize);
  for (let i = 0; i < tableSize / 2; i++) {
    p[i] = i;
  }
  for (let i = 0; i < tableSize / 2 - 1; i++) {
    const r = i + ~~(random() * (256 - i));
    const aux = p[i];
    p[i] = p[r];
    p[r] = aux;
  }
  for (let i = 256; i < tableSize; i++) {
    p[i] = p[i - 256];
  }
  return p;
}

// node_modules/d3-ease/dist/d3-ease.mjs
var linear = (t) => +t;
function cubicIn(t) {
  return t * t * t;
}
function cubicOut(t) {
  return --t * t * t + 1;
}
var exponent = 3;
var polyIn = (function custom(e) {
  e = +e;
  function polyIn2(t) {
    return Math.pow(t, e);
  }
  polyIn2.exponent = custom;
  return polyIn2;
})(exponent);
var polyOut = (function custom2(e) {
  e = +e;
  function polyOut2(t) {
    return 1 - Math.pow(1 - t, e);
  }
  polyOut2.exponent = custom2;
  return polyOut2;
})(exponent);
var polyInOut = (function custom3(e) {
  e = +e;
  function polyInOut2(t) {
    return ((t *= 2) <= 1 ? Math.pow(t, e) : 2 - Math.pow(2 - t, e)) / 2;
  }
  polyInOut2.exponent = custom3;
  return polyInOut2;
})(exponent);
var pi = Math.PI;
var halfPi = pi / 2;
function sinInOut(t) {
  return (1 - Math.cos(pi * t)) / 2;
}
function tpmt(x) {
  return (Math.pow(2, -10 * x) - 9765625e-10) * 1.0009775171065494;
}
var b1 = 4 / 11;
var b2 = 6 / 11;
var b3 = 8 / 11;
var b4 = 3 / 4;
var b5 = 9 / 11;
var b6 = 10 / 11;
var b7 = 15 / 16;
var b8 = 21 / 22;
var b9 = 63 / 64;
var b0 = 1 / b1 / b1;
var overshoot = 1.70158;
var backIn = (function custom4(s) {
  s = +s;
  function backIn2(t) {
    return (t = +t) * t * (s * (t - 1) + t);
  }
  backIn2.overshoot = custom4;
  return backIn2;
})(overshoot);
var backOut = (function custom5(s) {
  s = +s;
  function backOut2(t) {
    return --t * t * ((t + 1) * s + t) + 1;
  }
  backOut2.overshoot = custom5;
  return backOut2;
})(overshoot);
var backInOut = (function custom6(s) {
  s = +s;
  function backInOut2(t) {
    return ((t *= 2) < 1 ? t * t * ((s + 1) * t - s) : (t -= 2) * t * ((s + 1) * t + s) + 2) / 2;
  }
  backInOut2.overshoot = custom6;
  return backInOut2;
})(overshoot);
var tau = 2 * Math.PI;
var amplitude = 1;
var period = 0.3;
var elasticIn = (function custom7(a, p) {
  var s = Math.asin(1 / (a = Math.max(1, a))) * (p /= tau);
  function elasticIn2(t) {
    return a * tpmt(- --t) * Math.sin((s - t) / p);
  }
  elasticIn2.amplitude = function(a2) {
    return custom7(a2, p * tau);
  };
  elasticIn2.period = function(p2) {
    return custom7(a, p2);
  };
  return elasticIn2;
})(amplitude, period);
var elasticOut = (function custom8(a, p) {
  var s = Math.asin(1 / (a = Math.max(1, a))) * (p /= tau);
  function elasticOut2(t) {
    return 1 - a * tpmt(t = +t) * Math.sin((t + s) / p);
  }
  elasticOut2.amplitude = function(a2) {
    return custom8(a2, p * tau);
  };
  elasticOut2.period = function(p2) {
    return custom8(a, p2);
  };
  return elasticOut2;
})(amplitude, period);
var elasticInOut = (function custom9(a, p) {
  var s = Math.asin(1 / (a = Math.max(1, a))) * (p /= tau);
  function elasticInOut2(t) {
    return ((t = t * 2 - 1) < 0 ? a * tpmt(-t) * Math.sin((s - t) / p) : 2 - a * tpmt(t) * Math.sin((s + t) / p)) / 2;
  }
  elasticInOut2.amplitude = function(a2) {
    return custom9(a2, p * tau);
  };
  elasticInOut2.period = function(p2) {
    return custom9(a, p2);
  };
  return elasticInOut2;
})(amplitude, period);

// work/entree-bib.js
var import_hershey = __toESM(require_lib());
var export_hershey = import_hershey.default;

return {
  decompresserBase64,
  createNoise3D,
  easeCubicIn: cubicIn,
  easeCubicOut: cubicOut,
  easeLinear: linear,
  easeSinInOut: sinInOut,
  hershey: export_hershey,
};
});
