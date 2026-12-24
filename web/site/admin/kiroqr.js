
/*
 * KIRO QR code maker. Byte mode, versions 1 to 40, error correction level M.
 * Written from the QR Code standard (ISO/IEC 18004). No outside library, works offline.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KiroQR = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Index 0 is unused. Rows: L, M, Q, H.
  var ECC_PER_BLOCK = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
  ];
  var NUM_BLOCKS = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
  ];
  var LEVELS = { L: { row: 0, bits: 1 }, M: { row: 1, bits: 0 }, Q: { row: 2, bits: 3 }, H: { row: 3, bits: 2 } };

  function rawDataModules(ver) {
    var r = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var n = Math.floor(ver / 7) + 2;
      r -= (25 * n - 10) * n - 55;
      if (ver >= 7) r -= 36;
    }
    return r;
  }

  function dataCodewords(ver, lv) {
    return Math.floor(rawDataModules(ver) / 8) - ECC_PER_BLOCK[lv.row][ver] * NUM_BLOCKS[lv.row][ver];
  }

  function gfMul(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }

  function rsDivisor(degree) {
    var r = [];
    for (var i = 0; i < degree - 1; i++) r.push(0);
    r.push(1);
    var root = 1;
    for (var k = 0; k < degree; k++) {
      for (var j = 0; j < r.length; j++) {
        r[j] = gfMul(r[j], root);
        if (j + 1 < r.length) r[j] ^= r[j + 1];
      }
      root = gfMul(root, 0x02);
    }
    return r;
  }

  function rsRemainder(data, divisor) {
    var r = divisor.map(function () { return 0; });
    data.forEach(function (b) {
      var f = b ^ r.shift();
      r.push(0);
      divisor.forEach(function (c, i) { r[i] ^= gfMul(c, f); });
    });
    return r;
  }

  function utf8(text) {
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(text));
    var s = unescape(encodeURIComponent(text)), out = [];
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }

  function encode(text, level) {
    var lv = LEVELS[level || 'M'];
    if (!lv) throw new Error('Unknown QR level');
    var bytes = utf8(String(text));

    var ver = 1;
    for (; ver <= 40; ver++) {
      var cc = ver <= 9 ? 8 : 16;
      if (4 + cc + bytes.length * 8 <= dataCodewords(ver, lv) * 8) break;
    }
    if (ver > 40) throw new Error('Text is too long for a QR code');

    var bits = [];
    var put = function (val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4);
    put(bytes.length, ver <= 9 ? 8 : 16);
    bytes.forEach(function (b) { put(b, 8); });
    var capacity = dataCodewords(ver, lv) * 8;
    put(0, Math.min(4, capacity - bits.length));
    put(0, (8 - bits.length % 8) % 8);
    for (var pad = 0xEC; bits.length < capacity; pad ^= 0xEC ^ 0x11) put(pad, 8);
    var data = [];
    for (var i = 0; i < bits.length; i += 8) {
      var v = 0;
      for (var j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
      data.push(v);
    }

    // Split into blocks, add error correction, interleave.
    var numBlocks = NUM_BLOCKS[lv.row][ver];
    var eccLen = ECC_PER_BLOCK[lv.row][ver];
    var rawCodewords = Math.floor(rawDataModules(ver) / 8);
    var numShort = numBlocks - rawCodewords % numBlocks;
    var shortLen = Math.floor(rawCodewords / numBlocks);
    var divisor = rsDivisor(eccLen);
    var blocks = [];
    for (var b = 0, k = 0; b < numBlocks; b++) {
      var dat = data.slice(k, k + shortLen - eccLen + (b < numShort ? 0 : 1));
      k += dat.length;
      var ecc = rsRemainder(dat, divisor);
      if (b < numShort) dat.push(0);
      blocks.push(dat.concat(ecc));
    }
    var all = [];
    for (var c = 0; c < blocks[0].length; c++) {
      for (var bi = 0; bi < blocks.length; bi++) {
        if (c !== shortLen - eccLen || bi >= numShort) all.push(blocks[bi][c]);
      }
    }

    var size = ver * 4 + 17;
    var mod = [], fn = [];
    for (var y = 0; y < size; y++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    var setFn = function (x, y, dark) { mod[y][x] = dark; fn[y][x] = true; };

    // Timing patterns.
    for (var t = 0; t < size; t++) { setFn(6, t, t % 2 === 0); setFn(t, 6, t % 2 === 0); }
    // Finder patterns.
    [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (p) {
      for (var dy = -4; dy <= 4; dy++) {
        for (var dx = -4; dx <= 4; dx++) {
          var d = Math.max(Math.abs(dx), Math.abs(dy)), xx = p[0] + dx, yy = p[1] + dy;
          if (xx >= 0 && xx < size && yy >= 0 && yy < size) setFn(xx, yy, d !== 2 && d !== 4);
        }
      }
    });
    // Alignment patterns.
    var align = [];
    if (ver > 1) {
      var na = Math.floor(ver / 7) + 2;
      var step = Math.floor((ver * 8 + na * 3 + 5) / (na * 4 - 4)) * 2;
      align = [6];
      for (var pos = size - 7; align.length < na; pos -= step) align.splice(1, 0, pos);
    }
    align.forEach(function (ay, i) {
      align.forEach(function (ax, j) {
        if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) return;
        for (var dy = -2; dy <= 2; dy++) {
          for (var dx = -2; dx <= 2; dx++) setFn(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      });
    });

    var drawFormat = function (mask) {
      var d = (lv.bits << 3) | mask, rem = d;
      for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var bitsF = ((d << 10) | rem) ^ 0x5412;
      var bit = function (i) { return ((bitsF >>> i) & 1) !== 0; };
      for (var i0 = 0; i0 <= 5; i0++) setFn(8, i0, bit(i0));
      setFn(8, 7, bit(6));
      setFn(8, 8, bit(7));
      setFn(7, 8, bit(8));
      for (var i1 = 9; i1 < 15; i1++) setFn(14 - i1, 8, bit(i1));
      for (var i2 = 0; i2 < 8; i2++) setFn(size - 1 - i2, 8, bit(i2));
      for (var i3 = 8; i3 < 15; i3++) setFn(8, size - 15 + i3, bit(i3));
      setFn(8, size - 8, true);
    };
    drawFormat(0);

    if (ver >= 7) {
      var rv = ver;
      for (var q = 0; q < 12; q++) rv = (rv << 1) ^ ((rv >>> 11) * 0x1F25);
      var vb = (ver << 12) | rv;
      for (var m = 0; m < 18; m++) {
        var on = ((vb >>> m) & 1) !== 0, a = size - 11 + m % 3, bb = Math.floor(m / 3);
        setFn(a, bb, on);
        setFn(bb, a, on);
      }
    }

    // Place the codewords in the zigzag order.
    var idx = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var jj = 0; jj < 2; jj++) {
          var x = right - jj;
          var up = ((right + 1) & 2) === 0;
          var yy2 = up ? size - 1 - vert : vert;
          if (!fn[yy2][x] && idx < all.length * 8) {
            mod[yy2][x] = ((all[idx >>> 3] >>> (7 - (idx & 7))) & 1) !== 0;
            idx++;
          }
        }
      }
    }

    var maskFn = [
      function (x, y) { return (x + y) % 2 === 0; },
      function (x, y) { return y % 2 === 0; },
      function (x) { return x % 3 === 0; },
      function (x, y) { return (x + y) % 3 === 0; },
      function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; },
      function (x, y) { return x * y % 2 + x * y % 3 === 0; },
      function (x, y) { return (x * y % 2 + x * y % 3) % 2 === 0; },
      function (x, y) { return ((x + y) % 2 + x * y % 3) % 2 === 0; }
    ];
    var applyMask = function (mk) {
      for (var y3 = 0; y3 < size; y3++) {
        for (var x3 = 0; x3 < size; x3++) if (!fn[y3][x3] && maskFn[mk](x3, y3)) mod[y3][x3] = !mod[y3][x3];
      }
    };

    var addHistory = function (len, hist) {
      if (hist[0] === 0) len += size;
      hist.pop();
      hist.unshift(len);
    };
    var countPatterns = function (h) {
      var n = h[1];
      var core = n > 0 && h[2] === n && h[3] === n * 3 && h[4] === n && h[5] === n;
      return (core && h[0] >= n * 4 && h[6] >= n ? 1 : 0) + (core && h[6] >= n * 4 && h[0] >= n ? 1 : 0);
    };
    var terminate = function (color, len, hist) {
      if (color) { addHistory(len, hist); len = 0; }
      len += size;
      addHistory(len, hist);
      return countPatterns(hist);
    };
    var penalty = function () {
      var score = 0;
      var lineScore = function (get) {
        for (var a1 = 0; a1 < size; a1++) {
          var color = false, run = 0, hist = [0, 0, 0, 0, 0, 0, 0];
          for (var b1 = 0; b1 < size; b1++) {
            if (get(a1, b1) === color) {
              run++;
              if (run === 5) score += 3;
              else if (run > 5) score++;
            } else {
              addHistory(run, hist);
              if (!color) score += countPatterns(hist) * 40;
              color = get(a1, b1);
              run = 1;
            }
          }
          score += terminate(color, run, hist) * 40;
        }
      };
      lineScore(function (r, c) { return mod[r][c]; });
      lineScore(function (r, c) { return mod[c][r]; });
      var dark = 0;
      for (var y4 = 0; y4 < size; y4++) {
        for (var x4 = 0; x4 < size; x4++) {
          if (mod[y4][x4]) dark++;
          if (y4 < size - 1 && x4 < size - 1) {
            var col = mod[y4][x4];
            if (col === mod[y4][x4 + 1] && col === mod[y4 + 1][x4] && col === mod[y4 + 1][x4 + 1]) score += 3;
          }
        }
      }
      var total = size * size;
      score += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
      return score;
    };

    var best = 0, bestScore = Infinity;
    for (var mk = 0; mk < 8; mk++) {
      applyMask(mk);
      drawFormat(mk);
      var sc = penalty();
      if (sc < bestScore) { best = mk; bestScore = sc; }
      applyMask(mk);
    }
    applyMask(best);
    drawFormat(best);

    return { version: ver, size: size, mask: best, modules: mod };
  }

  // SVG path for the dark squares, with a 4-module quiet zone.
  function toSvgPath(qr, quiet) {
    var q = quiet == null ? 4 : quiet, d = '';
    for (var y = 0; y < qr.size; y++) {
      var x = 0;
      while (x < qr.size) {
        if (qr.modules[y][x]) {
          var s = x;
          while (x < qr.size && qr.modules[y][x]) x++;
          d += 'M' + (s + q) + ' ' + (y + q) + 'h' + (x - s) + 'v1h-' + (x - s) + 'z';
        } else {
          x++;
        }
      }
    }
    return { d: d, viewBox: '0 0 ' + (qr.size + 2 * q) + ' ' + (qr.size + 2 * q) };
  }

  return { encode: encode, toSvgPath: toSvgPath };
});

