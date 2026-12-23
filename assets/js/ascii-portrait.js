/*
 * Animated full upper-body Canvas ASCII portrait from assets/profile.jpeg.
 * Animation #1 of 2 on the entire site:
 *   - Full head-to-waist framing matching the real 758x1024 photo (no invented legs)
 *   - High resolution (up to 124 cols on desktop, responsive on phones) with true 0.775 aspect
 *   - Border flood-fill background removal (ceiling, yellow wall, blue curtain, rod blip)
 *     + connected-component cleanup + BFS outer-edge feathering
 *   - Zone-aware rendering: crisp sculpted face, velvety dark hair, quiet t-shirt silhouette,
 *     clear phone edge & camera bump, and bright detailed hand & ring
 *   - Single warm off-white (#F2ECE4) on warm matte charcoal (#121110) — seamless hero integration
 *   - Characters scatter & decode radially outward from the face in ~2.0 seconds
 *   - Subtle shimmer, calibrated natural blinking, soft gaze tracking, gentle torso breathing,
 *     soft outer-hair breeze, and interactive pointer/touch ripples
 *   - Renders a crisp static frame immediately for prefers-reduced-motion
 *
 * Living portrait techniques (border flood-fill, local contrast, BFS feathering,
 * blinking lids, gaze shift, breathing, gentle hair sway) adapted from
 * animated-ASCII-portrait (MIT License).
 */
(function () {
  var ASCII_BG = "#121110";
  var ASCII_INK = "#F2ECE4";
  var RAMP = "  .,':;-~=+*#%@";
  var SCRAMBLE = ".,':;-~=+*#%";
  var CHAR_ASPECT = 0.58;
  var ASSEMBLE_MS = 2000;
  var HOLD_MS = 7500;
  var SCATTER_MS = 1100;
  var CYCLE_MS = ASSEMBLE_MS + HOLD_MS + SCATTER_MS;

  // Full upper-body crop: trims only the pale ceiling strip at the very top.
  var CROP = {
    x: 0.0,
    y: 0.045,
    w: 1.0,
    h: 0.955
  };

  // Calibrated inside the full upper-body crop above for natural blinking & subtle gaze.
  var EYES_CALIB = [
    { x: 0.523, y: 0.269, w: 0.06, h: 0.032 },
    { x: 0.635, y: 0.302, w: 0.057, h: 0.032 }
  ];

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function smoothstep(edge0, edge1, x) {
    var t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function hash(a, b) {
    var s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  function rgbDist(r, g, b, tr, tg, tb) {
    var dr = r - tr;
    var dg = g - tg;
    var db = b - tb;
    return Math.sqrt(dr * dr + dg * dg + db * db) / 441.67;
  }

  function seededRandom(seed) {
    var s = seed % 2147483647;
    if (s <= 0) {
      s += 2147483646;
    }
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInCubic(t) {
    return t * t * t;
  }

  // 0 = open, 1 = closed. Blinks naturally every ~4.2s, occasionally twice.
  function blinkAmount(timeSec) {
    var period = 4.2;
    var n = Math.floor(timeSec / period);
    var local = timeSec - n * period - hash(n, 3) * 1.4;
    function oneBlink(x) {
      return x > 0 && x < 0.22 ? Math.sin((x / 0.22) * Math.PI) : 0;
    }
    return Math.max(oneBlink(local), hash(n, 9) > 0.72 ? oneBlink(local - 0.3) : 0);
  }

  function estimateBackground(r, g, b, u, v) {
    var lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    var rg = (r - g) / 255;
    var gb = (g - b) / 255;
    var br = (b - r) / 255;

    var ceiling = (1 - smoothstep(0.03, 0.095, v)) * smoothstep(0.68, 0.88, lum);

    var yellowness = gb - rg;
    var wallYellow = smoothstep(0.5, 0.68, lum) * smoothstep(0.042, 0.115, yellowness);
    var wallDist = 1 - smoothstep(0.05, 0.21, rgbDist(r, g, b, 240, 206, 138));
    var wallPaleLeft =
      (1 - smoothstep(0.32, 0.44, u)) * smoothstep(0.68, 0.86, lum) * (1 - smoothstep(0.14, 0.22, rg));
    var wallBleedTop =
      v < 0.42 && u < 0.45
        ? smoothstep(0.3, 0.5, lum) * smoothstep(0.015, 0.095, yellowness + 0.04)
        : 0;
    var wallLeftBright =
      v < 0.56 ? (1 - smoothstep(0.06, 0.16, u)) * smoothstep(0.72, 0.88, lum) : 0;

    var curtainBlue = smoothstep(0.06, 0.18, br) * smoothstep(0.16, 0.3, lum);
    var curtainRight =
      smoothstep(0.62, 0.78, u) * smoothstep(0.01, 0.11, br) * smoothstep(0.18, 0.34, lum);
    var curtainSatBlue = smoothstep(0.12, 0.25, br) * smoothstep(0.1, 0.22, lum);
    var curtainPane =
      smoothstep(0.56, 0.72, u) * smoothstep(0.52, 0.76, lum) * (1 - smoothstep(0.07, 0.15, rg));
    var curtainFarRight =
      smoothstep(0.84, 0.94, u) * smoothstep(0.03, 0.14, br) * smoothstep(0.1, 0.24, lum);

    var bottomSlit =
      smoothstep(0.68, 0.76, u) *
      (1 - smoothstep(0.82, 0.92, u)) *
      smoothstep(0.88, 0.95, v) *
      smoothstep(0.7, 0.9, lum);
    var jawGlint = smoothstep(0.55, 0.67, u) * smoothstep(0.36, 0.48, v) * smoothstep(0.74, 0.9, lum);
    var topRightWall =
      smoothstep(0.66, 0.76, u) * (1 - smoothstep(0.13, 0.22, v)) * smoothstep(0.45, 0.7, lum);
    var topRightRod = smoothstep(0.73, 0.77, u) * (1 - smoothstep(0.18, 0.25, v));
    var shirtLeftWall =
      (1 - smoothstep(0.02, 0.08, u)) * smoothstep(0.44, 0.56, v) * smoothstep(0.55, 0.78, lum);

    return clamp(
      Math.max(
        ceiling,
        wallYellow,
        wallDist * 0.96,
        wallPaleLeft,
        wallBleedTop * 0.92,
        wallLeftBright,
        curtainBlue * (u > 0.48 ? 1 : 0.7),
        curtainRight,
        curtainSatBlue,
        curtainPane,
        curtainFarRight,
        bottomSlit,
        jawGlint,
        topRightWall,
        topRightRod,
        shirtLeftWall
      ),
      0,
      1
    );
  }

  function buildCells(img, width, height) {
    var sx = img.naturalWidth * CROP.x;
    var sy = img.naturalHeight * CROP.y;
    var sw = img.naturalWidth * CROP.w;
    var sh = img.naturalHeight * CROP.h;
    var cropAspect = sw / sh;

    var drawW = width * 0.96;
    var drawH = drawW / cropAspect;
    if (drawH > height * 0.96) {
      drawH = height * 0.96;
      drawW = drawH * cropAspect;
    }
    var offsetX = (width - drawW) * 0.5;
    var offsetY = (height - drawH) * 0.5;

    var cols = width < 330 ? 80 : width < 430 ? 102 : 124;
    var cellW = drawW / cols;
    var cellH = cellW / CHAR_ASPECT;
    var rows = Math.max(40, Math.round(drawH / cellH));
    cellH = drawH / rows;

    var off = document.createElement("canvas");
    off.width = cols;
    off.height = rows;
    var octx = off.getContext("2d", { willReadFrequently: true });
    if (!octx) {
      return { cells: [], grid: [], cols: 0, rows: 0, fontSize: 6, eyeMidX: width * 0.5, eyeMidY: height * 0.3 };
    }

    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = "high";
    octx.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);
    var pixels = octx.getImageData(0, 0, cols, rows).data;

    var total = cols * rows;
    var lums = new Float32Array(total);
    var bgRaw = new Float32Array(total);

    for (var y = 0; y < rows; y++) {
      var v = (y + 0.5) / rows;
      for (var x = 0; x < cols; x++) {
        var u = (x + 0.5) / cols;
        var idx = y * cols + x;
        var p = idx * 4;
        var r = pixels[p];
        var g = pixels[p + 1];
        var b = pixels[p + 2];
        lums[idx] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        bgRaw[idx] = estimateBackground(r, g, b, u, v);
      }
    }

    // Flood-fill background from top, left, and right borders so dark shirt/hair stay intact.
    var bgFlood = new Uint8Array(total);
    var stack = [];
    for (var bx = 0; bx < cols; bx++) {
      stack.push(bx);
    }
    for (var by = 0; by < rows; by++) {
      stack.push(by * cols);
      stack.push(by * cols + (cols - 1));
    }
    while (stack.length) {
      var sIdx = stack.pop();
      if (bgFlood[sIdx] || bgRaw[sIdx] <= 0.42) {
        continue;
      }
      bgFlood[sIdx] = 1;
      var sxIdx = sIdx % cols;
      var syIdx = (sIdx - sxIdx) / cols;
      if (sxIdx + 1 < cols) stack.push(sIdx + 1);
      if (sxIdx - 1 >= 0) stack.push(sIdx - 1);
      if (syIdx + 1 < rows) stack.push(sIdx + cols);
      if (syIdx - 1 >= 0) stack.push(sIdx - cols);
    }

    for (var ty = 0; ty < rows; ty++) {
      var tv = (ty + 0.5) / rows;
      for (var tx = 0; tx < cols; tx++) {
        var tu = (tx + 0.5) / cols;
        var ti = ty * cols + tx;
        if (bgRaw[ti] > 0.65 && (tu > 0.56 || tv < 0.14 || tu < 0.1)) {
          bgFlood[ti] = 1;
        }
      }
    }

    var mask = new Uint8Array(total);
    for (var mi = 0; mi < total; mi++) {
      mask[mi] = bgFlood[mi] ? 0 : 1;
    }

    // Trim 1px bright yellow-wall halo pixels touching background in upper/edge regions.
    var trimmed = new Uint8Array(mask);
    for (var hy = 0; hy < rows; hy++) {
      var hv = (hy + 0.5) / rows;
      for (var hx = 0; hx < cols; hx++) {
        var hi = hy * cols + hx;
        if (!mask[hi]) {
          continue;
        }
        var touchesBg =
          (hx > 0 && bgFlood[hi - 1]) ||
          (hx < cols - 1 && bgFlood[hi + 1]) ||
          (hy > 0 && bgFlood[hi - cols]) ||
          (hy < rows - 1 && bgFlood[hi + cols]);
        if (touchesBg && lums[hi] > 0.34 && (hv < 0.48 || hx < cols * 0.16 || hx > cols * 0.8)) {
          trimmed[hi] = 0;
        }
      }
    }
    mask = trimmed;

    // Remove residual dark curtain edge strip past the right silhouette.
    for (var ry = 0; ry < rows; ry++) {
      var rv = (ry + 0.5) / rows;
      for (var rx = 0; rx < cols; rx++) {
        var ru = (rx + 0.5) / cols;
        if ((ru > 0.88 && rv < 0.68) || ru > 0.92) {
          mask[ry * cols + rx] = 0;
        }
      }
    }

    // Keep only connected foreground regions larger than 40 cells (removes stray curtain specks).
    var visited = new Uint8Array(total);
    for (var ci0 = 0; ci0 < total; ci0++) {
      if (!mask[ci0] || visited[ci0]) {
        continue;
      }
      var comp = [];
      var cst = [ci0];
      visited[ci0] = 1;
      while (cst.length) {
        var cur = cst.pop();
        comp.push(cur);
        var cx0 = cur % cols;
        var cy0 = (cur - cx0) / cols;
        if (cx0 + 1 < cols && mask[cur + 1] && !visited[cur + 1]) {
          visited[cur + 1] = 1;
          cst.push(cur + 1);
        }
        if (cx0 - 1 >= 0 && mask[cur - 1] && !visited[cur - 1]) {
          visited[cur - 1] = 1;
          cst.push(cur - 1);
        }
        if (cy0 + 1 < rows && mask[cur + cols] && !visited[cur + cols]) {
          visited[cur + cols] = 1;
          cst.push(cur + cols);
        }
        if (cy0 - 1 >= 0 && mask[cur - cols] && !visited[cur - cols]) {
          visited[cur - cols] = 1;
          cst.push(cur - cols);
        }
      }
      if (comp.length < 40) {
        for (var k = 0; k < comp.length; k++) {
          mask[comp[k]] = 0;
        }
      }
    }

    // BFS distance from background for silky outer-edge feathering.
    var dist = new Int16Array(total);
    var queue = [];
    for (var qi = 0; qi < total; qi++) {
      if (!mask[qi]) {
        dist[qi] = 0;
        queue.push(qi);
      } else {
        dist[qi] = 99;
      }
    }
    var head = 0;
    while (head < queue.length) {
      var qcur = queue[head++];
      var nextDist = dist[qcur] + 1;
      if (nextDist > 5) {
        continue;
      }
      var qx = qcur % cols;
      var qy = (qcur - qx) / cols;
      var nbrs = [
        [qx - 1, qy],
        [qx + 1, qy],
        [qx, qy - 1],
        [qx, qy + 1]
      ];
      for (var ni = 0; ni < 4; ni++) {
        var nnx = nbrs[ni][0];
        var nny = nbrs[ni][1];
        if (nnx >= 0 && nnx < cols && nny >= 0 && nny < rows) {
          var nIdx = nny * cols + nnx;
          if (dist[nIdx] > nextDist) {
            dist[nIdx] = nextDist;
            queue.push(nIdx);
          }
        }
      }
    }

    function localMean(x, y) {
      var sum = 0;
      var n = 0;
      for (var yy = y - 2; yy <= y + 2; yy++) {
        for (var xx = x - 3; xx <= x + 3; xx++) {
          if (xx >= 0 && xx < cols && yy >= 0 && yy < rows) {
            var ii = yy * cols + xx;
            if (mask[ii]) {
              sum += lums[ii];
              n++;
            }
          }
        }
      }
      return n ? sum / n : lums[y * cols + x];
    }

    // Stretch contrast strictly over lit subject tones so face & hand stay sculptural.
    var litVals = [];
    for (var li = 0; li < total; li++) {
      if (mask[li] && lums[li] > 0.14) {
        litVals.push(lums[li]);
      }
    }
    litVals.sort(function (a, b) {
      return a - b;
    });
    var lowP = 0.06;
    var highP = litVals.length > 10 ? litVals[Math.floor(litVals.length * 0.985)] : 0.74;
    var span = Math.max(0.25, highP - lowP);

    var rand = seededRandom(20261222);
    var cells = [];
    var grid = new Array(rows);
    for (var gr = 0; gr < rows; gr++) {
      grid[gr] = new Array(cols);
    }

    for (var cy = 0; cy < rows; cy++) {
      var vNorm = (cy + 0.5) / rows;
      for (var cx = 0; cx < cols; cx++) {
        var uNorm = (cx + 0.5) / cols;
        var ci = cy * cols + cx;
        if (!mask[ci]) {
          continue;
        }

        var bottomFade = 1 - smoothstep(0.89, 0.995, vNorm);
        var sideFade = smoothstep(0, 0.045, uNorm) * (1 - smoothstep(0.955, 1, uNorm));
        var feather = smoothstep(0, 2.8, dist[ci]);
        var kEff = clamp((0.35 + 0.65 * feather) * bottomFade * sideFade, 0, 1);
        if (kEff < 0.08) {
          continue;
        }

        var base = lums[ci];
        var detail = base - localMean(cx, cy);

        var inFace =
          Math.pow((uNorm - 0.5) / 0.24, 2) + Math.pow((vNorm - 0.26) / 0.22, 2) <= 1;
        var inHair = vNorm < 0.27 && base < 0.175;
        var inPhone = uNorm >= 0.42 && uNorm <= 0.625 && vNorm >= 0.465 && vNorm <= 0.76 && base < 0.29;
        var isDarkShirt = !inHair && !inFace && !inPhone && vNorm > 0.42 && base < 0.19;

        var norm = clamp((base - lowP) / span, 0, 1);
        var toned = clamp(norm + detail * (inFace ? 1.85 : 1.55), 0, 1);
        toned = Math.pow(toned, inFace ? 1.46 : 1.32);
        toned = toned * toned * (3 - 2 * toned);
        if (inFace) {
          toned *= 0.94;
        }

        var lL = cx > 0 && mask[ci - 1] ? lums[ci - 1] : base;
        var lR = cx < cols - 1 && mask[ci + 1] ? lums[ci + 1] : base;
        var lU = cy > 0 && mask[ci - cols] ? lums[ci - cols] : base;
        var lD = cy < rows - 1 && mask[ci + cols] ? lums[ci + cols] : base;
        var edge = Math.min(1, Math.sqrt((lR - lL) * (lR - lL) + (lD - lU) * (lD - lU)) * 3);

        var nHash = Math.sin(cx * 12.9898 + cy * 78.233) * 43758.5453;
        nHash = nHash - Math.floor(nHash);

        var ch;
        var alpha;
        var rampIdx = 1;

        if (inHair) {
          var wave = 0.5 + 0.5 * Math.sin(cx * 0.22 - cy * 0.14 + nHash * 0.8);
          var hVal = (0.095 + 0.045 * wave + Math.max(0, detail) * 1.35) * kEff;
          alpha = Math.min(0.42, clamp(0.18 + hVal * 0.75, 0.18, 0.42));
          ch = hVal > 0.24 ? ":" : hVal > 0.15 && wave > 0.58 ? "-" : wave > 0.42 ? "." : "'";
        } else if (isDarkShirt) {
          var sVal =
            (0.075 + edge * 0.22 + Math.max(0, detail) * 1.25 + (nHash - 0.5) * 0.015) * kEff;
          if (sVal < 0.04) {
            continue;
          }
          if (edge > 0.24) {
            ch = sVal > 0.18 ? ":" : "-";
            alpha = clamp(0.24 + sVal * 0.7, 0.24, 0.46);
          } else {
            ch = nHash > 0.35 ? "." : ",";
            alpha = clamp(0.14 + sVal * 0.55, 0.14, 0.28);
          }
        } else if (inPhone) {
          var pVal = Math.max(toned, 0.13 + edge * 0.28) * kEff;
          if (pVal < 0.06) {
            continue;
          }
          rampIdx = clamp(Math.round(pVal * (RAMP.length - 1)), 1, RAMP.length - 1);
          ch = RAMP.charAt(rampIdx);
          if (base > 0.2 && base < 0.3 && edge < 0.16) {
            ch = ":";
          }
          alpha = clamp(0.2 + pVal * 0.62, 0.2, 0.58);
        } else {
          var val = toned * kEff;
          if (val < 0.065) {
            continue;
          }
          rampIdx = clamp(Math.round(val * (RAMP.length - 1)), 1, RAMP.length - 1);
          ch = RAMP.charAt(rampIdx);
          if (ch === " ") {
            continue;
          }
          alpha = clamp(0.2 + Math.pow(val, 0.88) * 0.8, 0.2, 1);
        }

        var drawX = offsetX + (cx + 0.5) * cellW;
        var drawY = offsetY + (cy + 0.5) * cellH;

        var angle = rand() * Math.PI * 2;
        var radius = Math.max(width, height) * (0.28 + rand() * 0.48);
        var startX = clamp(width * 0.5 + Math.cos(angle) * radius, cellW, width - cellW);
        var startY = clamp(height * 0.5 + Math.sin(angle) * radius, cellH, height - cellH);

        // Assemble outward from the face center so eyes & face lock in first.
        var faceDist = Math.sqrt(
          Math.pow((uNorm - 0.52) / 0.45, 2) + Math.pow((vNorm - 0.3) / 0.72, 2)
        );
        var delay = clamp(faceDist * 0.22 + rand() * 0.16, 0, 0.38);

        var hairDist = Math.sqrt(
          Math.pow((uNorm - 0.52) / 0.22, 2) + Math.pow((vNorm - 0.18) / 0.15, 2)
        );
        var hairWeight = inHair ? smoothstep(0.45, 1.05, hairDist) : 0;
        var bodyWeight = smoothstep(0.46, 0.92, vNorm);

        var cell = {
          c: cx,
          r: cy,
          tx: drawX,
          ty: drawY,
          sx: startX,
          sy: startY,
          alpha: alpha,
          rampIdx: rampIdx,
          char: ch,
          quiet: inHair || isDarkShirt,
          delay: delay,
          phase: rand() * Math.PI * 2,
          shimmerSpeed: 0.7 + rand() * 1.1,
          scrambleSeed: Math.floor(rand() * 100),
          hairWeight: hairWeight,
          bodyWeight: bodyWeight,
          eye: null
        };
        cells.push(cell);
        grid[cy][cx] = cell;
      }
    }

    // Tag calibrated eye ellipses for natural blinking and soft pointer gaze.
    for (var ei = 0; ei < EYES_CALIB.length; ei++) {
      var e = EYES_CALIB[ei];
      var ecx = e.x * cols;
      var ecy = e.y * rows;
      var rx = (e.w * cols) / 2;
      var ry = Math.max((e.h * rows) / 2, 1.5);
      var lidRow = clamp(Math.round(ecy - ry - 1.2), 0, rows - 1);
      var lidCol = clamp(Math.round(ecx), 0, cols - 1);
      var lidCell = grid[lidRow] && grid[lidRow][lidCol];
      var lidChar = lidCell ? lidCell.char : "=";
      var lidAlpha = lidCell ? lidCell.alpha : 0.72;

      for (
        var er = Math.max(0, Math.floor(ecy - ry));
        er <= Math.min(rows - 1, Math.ceil(ecy + ry));
        er++
      ) {
        for (
          var ec = Math.max(0, Math.floor(ecx - rx));
          ec <= Math.min(cols - 1, Math.ceil(ecx + rx));
          ec++
        ) {
          var target = grid[er] && grid[er][ec];
          if (!target) {
            continue;
          }
          var eu = (ec - ecx) / rx;
          var ev = (er - ecy) / ry;
          if (eu * eu + ev * ev <= 1) {
            target.eye = { u: eu, v: ev, lidChar: lidChar, lidAlpha: lidAlpha };
          }
        }
      }
    }

    return {
      cells: cells,
      grid: grid,
      cols: cols,
      rows: rows,
      fontSize: Math.max(4.0, Math.min(8.6, cellH * 1.08)),
      eyeMidX: offsetX + (EYES_CALIB[0].x + EYES_CALIB[1].x) * 0.5 * drawW,
      eyeMidY: offsetY + (EYES_CALIB[0].y + EYES_CALIB[1].y) * 0.5 * drawH
    };
  }

  function initAsciiPortrait() {
    var canvas = document.querySelector("[data-ascii-canvas]");
    if (!canvas) {
      return;
    }
    var ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    var src = canvas.getAttribute("data-src") || "./assets/profile.jpeg";
    var fallback = document.querySelector("[data-ascii-fallback]");
    var reduceMotion = Boolean(
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );

    var state = {
      img: null,
      cells: [],
      grid: [],
      cols: 0,
      rows: 0,
      width: 0,
      height: 0,
      fontSize: 6.5,
      eyeMidX: 0,
      eyeMidY: 0,
      dpr: 1,
      startTime: 0,
      assembled: reduceMotion,
      rafId: 0,
      visible: true,
      gaze: { x: 0, y: 0 },
      pointer: { x: -9999, y: -9999, active: false, energy: 0 },
      rippleWave: { x: 0, y: 0, age: 99 }
    };

    function measureAndBuild() {
      if (!state.img || !state.img.naturalWidth) {
        return;
      }
      var rect = canvas.getBoundingClientRect();
      var width = Math.max(200, Math.round(rect.width));
      var height = Math.max(260, Math.round(rect.height));
      var dpr = Math.min(window.devicePixelRatio || 1, 2);

      state.width = width;
      state.height = height;
      state.dpr = dpr;

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      var built = buildCells(state.img, width, height);
      state.cells = built.cells;
      state.grid = built.grid;
      state.cols = built.cols;
      state.rows = built.rows;
      state.fontSize = built.fontSize;
      state.eyeMidX = built.eyeMidX;
      state.eyeMidY = built.eyeMidY;

      drawFrame(performance.now());
    }

    function drawFrame(now) {
      if (!state.width || !state.height) {
        return;
      }

      ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
      ctx.fillStyle = ASCII_BG;
      ctx.fillRect(0, 0, state.width, state.height);

      if (!state.cells.length) {
        return;
      }

      ctx.font =
        "600 " +
        state.fontSize.toFixed(2) +
        "px 'IBM Plex Mono', ui-monospace, 'Cascadia Mono', Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = ASCII_INK;

      var elapsed = state.startTime ? now - state.startTime : ASSEMBLE_MS;
      var cyclePos = reduceMotion ? ASSEMBLE_MS + 1000 : ((elapsed % CYCLE_MS) + CYCLE_MS) % CYCLE_MS;
      var phase = "hold";
      var assembleProgress = 1;
      var scatterProgress = 0;

      if (!reduceMotion) {
        if (cyclePos < ASSEMBLE_MS) {
          phase = "assemble";
          assembleProgress = cyclePos / ASSEMBLE_MS;
        } else if (cyclePos >= ASSEMBLE_MS + HOLD_MS) {
          phase = "scatter";
          scatterProgress = (cyclePos - ASSEMBLE_MS - HOLD_MS) / SCATTER_MS;
        }
      }
      state.assembled = phase === "hold";

      var timeSec = now * 0.001;
      var pointerRadius = Math.max(54, state.width * 0.16);
      var pointerRadiusSq = pointerRadius * pointerRadius;
      var rippleAge = state.rippleWave.age;
      var rippleRadius = rippleAge * 230;
      var rippleActive = !reduceMotion && rippleAge < 1.5;

      if (state.pointer.active) {
        state.pointer.energy = Math.min(1, state.pointer.energy + 0.18);
      } else {
        state.pointer.energy *= 0.9;
      }

      var pEnergy = state.pointer.energy;
      var px = state.pointer.x;
      var py = state.pointer.y;

      var breathe = reduceMotion ? 0 : Math.sin(timeSec * 1.25);
      var blink = reduceMotion || !state.assembled ? 0 : blinkAmount(timeSec);

      if (!reduceMotion && state.assembled) {
        var wanderX = Math.sin(timeSec * 0.4) * 0.35;
        var wanderY = Math.sin(timeSec * 0.3) * 0.18;
        var targetX =
          wanderX + (clamp((px - state.eyeMidX) / 220, -0.85, 0.85) - wanderX) * pEnergy;
        var targetY =
          wanderY + (clamp((py - state.eyeMidY) / 220, -0.6, 0.6) - wanderY) * pEnergy;
        state.gaze.x += (targetX - state.gaze.x) * 0.08;
        state.gaze.y += (targetY - state.gaze.y) * 0.08;
      }

      var gazeShiftC = Math.round(state.gaze.x * 1.2);
      var gazeShiftR = Math.round(state.gaze.y * 0.6);
      var lastAlpha = -1;

      for (var i = 0; i < state.cells.length; i++) {
        var cell = state.cells[i];
        var drawX = cell.tx;
        var drawY = cell.ty;
        var alpha = cell.alpha;
        var ch = cell.char;

        if (phase === "assemble") {
          var localT = clamp((assembleProgress - cell.delay) / (1 - cell.delay), 0, 1);
          var eased = easeOutCubic(localT);
          drawX = cell.sx + (cell.tx - cell.sx) * eased;
          drawY = cell.sy + (cell.ty - cell.sy) * eased;
          alpha *= 0.38 + 0.62 * eased;
          if (localT < 0.7) {
            ch = SCRAMBLE.charAt(Math.floor(timeSec * 24 + cell.scrambleSeed) % SCRAMBLE.length);
          }
        } else if (phase === "scatter") {
          var outDelay = cell.delay * 0.75;
          var outT = clamp((scatterProgress - outDelay) / (1 - outDelay), 0, 1);
          var outEase = easeInCubic(outT);
          drawX = cell.tx + (cell.sx - cell.tx) * outEase;
          drawY = cell.ty + (cell.sy - cell.ty) * outEase;
          alpha *= 1 - 0.62 * outEase;
          if (outT > 0.28) {
            ch = SCRAMBLE.charAt(Math.floor(timeSec * 20 + cell.scrambleSeed) % SCRAMBLE.length);
          }
        } else if (!reduceMotion) {
          var shimmer = Math.sin(timeSec * cell.shimmerSpeed + cell.phase);
          if (!cell.quiet) {
            alpha = clamp(cell.alpha + shimmer * 0.045, 0.16, 1);
            if (shimmer > 0.93 && cell.rampIdx < RAMP.length - 1) {
              ch = RAMP.charAt(cell.rampIdx + 1);
            } else if (shimmer < -0.94 && cell.rampIdx > 2) {
              ch = RAMP.charAt(cell.rampIdx - 1);
            }
          } else {
            alpha = clamp(cell.alpha + shimmer * 0.02, 0.12, 0.44);
          }

          if (cell.bodyWeight > 0) {
            drawY -= breathe * 1.65 * cell.bodyWeight;
          }

          if (cell.hairWeight > 0) {
            var gust = Math.pow(0.5 + 0.5 * Math.sin(timeSec * 1.1 + cell.phase - cell.r * 0.08), 2);
            drawX += gust * 1.15 * cell.hairWeight;
            drawY -= gust * 0.25 * cell.hairWeight;
          }

          if (cell.eye) {
            var srcRow = state.grid[cell.r - gazeShiftR];
            var srcCell = srcRow && srcRow[cell.c - gazeShiftC];
            if (srcCell && srcCell.eye && Math.abs(cell.eye.u) < 0.85) {
              ch = srcCell.char;
              alpha = srcCell.alpha;
            }
            var lidLine = -1 + 2.2 * blink;
            if (cell.eye.v < lidLine - 0.32) {
              ch = cell.eye.lidChar;
              alpha = cell.eye.lidAlpha;
            } else if (cell.eye.v < lidLine + 0.32 && blink > 0.06) {
              ch = "-";
              alpha = 0.28;
            }
          }

          if (pEnergy > 0.02) {
            var dx = cell.tx - px;
            var dy = cell.ty - py;
            var distSq = dx * dx + dy * dy;
            if (distSq > 0.5 && distSq < pointerRadiusSq) {
              var dist = Math.sqrt(distSq);
              var falloff = 1 - dist / pointerRadius;
              var wave = Math.sin(dist * 0.22 - timeSec * 8.5) * falloff * falloff * 5.0 * pEnergy;
              drawX += (dx / dist) * wave;
              drawY += (dy / dist) * wave;
              alpha = clamp(alpha + falloff * 0.24 * pEnergy, 0.14, 1);
            }
          }

          if (rippleActive) {
            var rx = cell.tx - state.rippleWave.x;
            var ry = cell.ty - state.rippleWave.y;
            var rDist = Math.sqrt(rx * rx + ry * ry);
            var band = Math.abs(rDist - rippleRadius);
            if (band < 28 && rDist > 1) {
              var ringForce = (1 - band / 28) * (1 - rippleAge / 1.5) * 4.5;
              drawX += (rx / rDist) * ringForce;
              drawY += (ry / rDist) * ringForce;
              alpha = clamp(alpha + ringForce * 0.055, 0.14, 1);
            }
          }
        }

        var roundedAlpha = Math.round(alpha * 25) / 25;
        if (roundedAlpha !== lastAlpha) {
          ctx.globalAlpha = roundedAlpha;
          lastAlpha = roundedAlpha;
        }
        ctx.fillText(ch, drawX, drawY);
      }

      ctx.globalAlpha = 1;
    }

    var lastFrame = 0;
    function tick(now) {
      if (document.hidden || !state.visible || reduceMotion) {
        state.rafId = 0;
        return;
      }

      var dt = lastFrame ? Math.min(0.05, (now - lastFrame) * 0.001) : 0.016;
      lastFrame = now;
      state.rippleWave.age += dt;

      drawFrame(now);
      state.rafId = window.requestAnimationFrame(tick);
    }

    function startLoop() {
      if (reduceMotion || state.rafId || document.hidden || !state.visible) {
        return;
      }
      lastFrame = 0;
      state.rafId = window.requestAnimationFrame(tick);
    }

    function stopLoop() {
      if (state.rafId) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }
    }

    function updatePointer(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      state.pointer.x = clientX - rect.left;
      state.pointer.y = clientY - rect.top;
      state.pointer.active = true;
    }

    canvas.addEventListener("pointermove", function (event) {
      if (reduceMotion) {
        return;
      }
      updatePointer(event.clientX, event.clientY);
    });

    canvas.addEventListener("pointerleave", function () {
      state.pointer.active = false;
    });

    canvas.addEventListener("pointercancel", function () {
      state.pointer.active = false;
    });

    canvas.addEventListener("pointerdown", function (event) {
      if (reduceMotion) {
        return;
      }
      var rect = canvas.getBoundingClientRect();
      state.rippleWave.x = event.clientX - rect.left;
      state.rippleWave.y = event.clientY - rect.top;
      state.rippleWave.age = 0;
      updatePointer(event.clientX, event.clientY);
    });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    });

    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(
        function (entries) {
          state.visible = Boolean(entries[0] && entries[0].isIntersecting);
          if (state.visible) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.05 }
      );
      observer.observe(canvas);
    }

    var resizeTimer = 0;
    window.addEventListener("resize", function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(measureAndBuild, 120);
    });

    var img = new Image();
    img.decoding = "async";
    img.onload = function () {
      state.img = img;
      if (fallback) {
        fallback.hidden = true;
      }
      measureAndBuild();
      if (reduceMotion) {
        state.assembled = true;
        drawFrame(performance.now());
      } else {
        state.startTime = performance.now();
        startLoop();
      }
    };
    img.onerror = function () {
      if (fallback) {
        fallback.textContent = "Portrait could not be loaded.";
        fallback.hidden = false;
      }
    };
    img.src = src;

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (state.img) {
          drawFrame(performance.now());
        }
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAsciiPortrait);
  } else {
    initAsciiPortrait();
  }
})();
