/* =========================================================================
   vision.js — 纯计算模块（不依赖 p5）
   负责：灰度采样、相机抖动补偿、运动残留热图、块匹配追踪、取样点选择、
         运动特征提取与分类。所有坐标均为「探针分辨率」(probe) 下的像素。
   ========================================================================= */
(function (root) {
  'use strict';

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  /* ---------- 探针：把视频缩小成灰度数组 ---------- */
  class Probe {
    constructor() {
      this.w = 0; this.h = 0; this.has = false;
      if (typeof document !== 'undefined') {
        this.canvas = document.createElement('canvas');
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
      }
    }
    setup(vw, vh, pw) {
      this.w = Math.max(16, pw | 0);
      this.h = Math.max(16, Math.round((this.w * vh) / vw));
      if (this.canvas) { this.canvas.width = this.w; this.canvas.height = this.h; }
      const n = this.w * this.h;
      this.cur = new Float32Array(n);
      this.prev = new Float32Array(n);
      this.heat = new Float32Array(n);
      this.heat2 = new Float32Array(n);
      this.has = false;
    }
    grab(source) {
      this.ctx.drawImage(source, 0, 0, this.w, this.h);
      this.ingest(this.ctx.getImageData(0, 0, this.w, this.h).data);
    }
    ingest(rgba) {
      const t = this.prev; this.prev = this.cur; this.cur = t;
      const c = this.cur, n = this.w * this.h;
      for (let i = 0, j = 0; i < n; i++, j += 4) c[i] = 0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2];
      if (!this.has) { this.prev.set(c); this.has = true; }
    }
    syncPrev() { this.prev.set(this.cur); }
    clearHeat() { this.heat.fill(0); this.heat2.fill(0); }
  }

  /* ---------- 全局位移（手持相机抖动）估计：整帧块匹配 ---------- */
  function estimateShift(P, R, stride) {
    const { w, h, cur, prev } = P;
    const m = R + 2;
    let best = Infinity, bx = 0, by = 0;
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        let s = 0, n = 0;
        for (let y = m; y < h - m; y += stride) {
          const ro = y * w, rc = (y + dy) * w + dx;
          for (let x = m; x < w - m; x += stride) { s += Math.abs(cur[rc + x] - prev[ro + x]); n++; }
        }
        s = (s / n) * (1 + 0.004 * (dx * dx + dy * dy)); // 轻微偏向「没有移动」
        if (s < best) { best = s; bx = dx; by = dy; }
      }
    }
    return { x: bx, y: by, err: best };
  }

  /* ---------- 运动残留热图（已扣除相机位移） ---------- */
  function updateHeat(P, g, threshold, decay) {
    const { w, h, cur, prev, heat, heat2 } = P;
    let sum = 0;
    for (let y = 0; y < h; y++) {
      const py = y - g.y;
      for (let x = 0; x < w; x++) {
        const i = y * w + x, px = x - g.x;
        let d = 0, ho = 0;
        if (px >= 0 && px < w && py >= 0 && py < h) {
          const j = py * w + px;
          d = Math.abs(cur[i] - prev[j]);
          ho = heat[j];
        }
        d = d > threshold ? d - threshold : 0;
        heat2[i] = ho * decay + d;
        sum += d;
      }
    }
    P.heat = heat2; P.heat2 = heat;
    return sum / (w * h); // 平均运动能量
  }

  function renderHeat(P, imageData, gain, rgb) {
    const d = imageData.data, hm = P.heat, n = P.w * P.h;
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const a = hm[i] * gain;
      d[j] = rgb[0]; d[j + 1] = rgb[1]; d[j + 2] = rgb[2];
      d[j + 3] = a > 255 ? 255 : a;
    }
  }

  /* ---------- 单点块匹配追踪（含亚像素抛物线拟合） ---------- */
  function trackPoint(P, x, y, g, S, r) {
    const { w, h, cur, prev } = P;
    const cx = Math.round(x), cy = Math.round(y);
    const ext = r + S + Math.max(Math.abs(g.x), Math.abs(g.y)) + 1;
    if (cx - ext < 0 || cy - ext < 0 || cx + ext >= w || cy + ext >= h) return null;
    const n = (2 * r + 1) * (2 * r + 1);
    let mu = 0;
    for (let py = -r; py <= r; py++) for (let px = -r; px <= r; px++) mu += prev[(cy + py) * w + cx + px];
    mu /= n;
    let vr = 0;
    for (let py = -r; py <= r; py++) for (let px = -r; px <= r; px++) { const v = prev[(cy + py) * w + cx + px] - mu; vr += v * v; }
    const D = 2 * S + 1, sad = new Float32Array(D * D);
    let best = Infinity, bi = 0;
    for (let j = 0; j < D; j++) {
      const oy = g.y + j - S;
      for (let i = 0; i < D; i++) {
        const ox = g.x + i - S;
        let s = 0;
        for (let py = -r; py <= r; py++) {
          const rp = (cy + py) * w + cx, rc = (cy + py + oy) * w + cx + ox;
          for (let px = -r; px <= r; px++) s += Math.abs(cur[rc + px] - prev[rp + px]);
        }
        sad[j * D + i] = s;
        if (s < best) { best = s; bi = j * D + i; }
      }
    }
    const bj = (bi / D) | 0, bx = bi % D;
    let fx = 0, fy = 0;
    if (bx > 0 && bx < D - 1) { const a = sad[bi - 1], c = sad[bi + 1], den = a - 2 * best + c; if (den > 1e-6) fx = (0.5 * (a - c)) / den; }
    if (bj > 0 && bj < D - 1) { const a = sad[bi - D], c = sad[bi + D], den = a - 2 * best + c; if (den > 1e-6) fy = (0.5 * (a - c)) / den; }
    return {
      lx: bx - S + fx, ly: bj - S + fy,           // 相对相机位移的「植物自身」位移
      err: best / n, tex: Math.sqrt(vr / n),
      edge: bx === 0 || bx === D - 1 || bj === 0 || bj === D - 1,
    };
  }

  /* ---------- 选择新的追踪点（Shi–Tomasi 角点 × 运动热度） ---------- */
  function seedPoints(P, existing, n, opt) {
    const { w, h, cur, heat } = P;
    const st = 3, m = Math.max(4, opt.margin | 0);
    let hmax = 1e-6;
    for (let i = 0; i < heat.length; i++) if (heat[i] > hmax) hmax = heat[i];
    const cands = [];
    for (let y = m; y < h - m; y += st) {
      for (let x = m; x < w - m; x += st) {
        let sxx = 0, syy = 0, sxy = 0;
        for (let yy = -2; yy <= 2; yy++) for (let xx = -2; xx <= 2; xx++) {
          const i = (y + yy) * w + x + xx;
          const gx = cur[i + 1] - cur[i - 1], gy = cur[i + w] - cur[i - w];
          sxx += gx * gx; syy += gy * gy; sxy += gx * gy;
        }
        const tr = (sxx + syy) / 2;
        const lam = tr - Math.sqrt(((sxx - syy) / 2) ** 2 + sxy * sxy);
        if (lam < opt.minEigen) continue;
        let hv = 0;
        for (let yy = -2; yy <= 2; yy += 2) for (let xx = -2; xx <= 2; xx += 2) hv += heat[(y + yy) * w + x + xx];
        hv = clamp01(hv / 9 / hmax);
        cands.push({ x, y, s: Math.sqrt(lam) * (1 - opt.bias + opt.bias * hv) * (0.6 + 0.8 * Math.random()) });
      }
    }
    cands.sort((a, b) => b.s - a.s);
    const out = [], md2 = opt.minDist * opt.minDist;
    for (const c of cands) {
      if (out.length >= n) break;
      let ok = true;
      for (const e of existing) if ((e.x - c.x) ** 2 + (e.y - c.y) ** 2 < md2) { ok = false; break; }
      if (ok) for (const e of out) if ((e.x - c.x) ** 2 + (e.y - c.y) ** 2 < md2) { ok = false; break; }
      if (ok) out.push({ x: c.x, y: c.y });
    }
    return out;
  }

  /* ---------- 运动特征 ----------
     samples: [{vx, vy, lx, ly, t}]  速度单位：px/s（1080p 参考尺度）           */
  function computeFeatures(s) {
    const n = s.length;
    if (n < 4) return null;
    let sp = 0, maxSp = 0, sx = 0, sy = 0, path = 0, jit = 0, jn = 0;
    let cxx = 0, cyy = 0, cxy = 0;
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    for (let i = 0; i < n; i++) {
      const a = s[i], m = Math.hypot(a.vx, a.vy);
      const dt = i > 0 ? Math.max(1e-3, a.t - s[i - 1].t) : 1 / 30;
      sp += m; if (m > maxSp) maxSp = m;
      sx += a.vx * dt; sy += a.vy * dt; path += m * dt;
      cxx += a.vx * a.vx; cyy += a.vy * a.vy; cxy += a.vx * a.vy;
      if (a.lx < minx) minx = a.lx; if (a.lx > maxx) maxx = a.lx;
      if (a.ly < miny) miny = a.ly; if (a.ly > maxy) maxy = a.ly;
      if (i > 0) {
        const b = s[i - 1], mb = Math.hypot(b.vx, b.vy);
        if (m > 3 && mb > 3) {
          let d = Math.atan2(a.vy, a.vx) - Math.atan2(b.vy, b.vx);
          while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
          jit += Math.abs(d); jn++;
        }
      }
    }
    sp /= n;
    const ang = 0.5 * Math.atan2(2 * cxy, cxx - cyy), ux = Math.cos(ang), uy = Math.sin(ang);
    let flips = 0, lastSign = 0;
    for (let i = 0; i < n; i++) {
      const pr = s[i].vx * ux + s[i].vy * uy;
      if (Math.abs(pr) < 3) continue;
      const sg = pr > 0 ? 1 : -1;
      if (lastSign && sg !== lastSign) flips++;
      lastSign = sg;
    }
    const dur = Math.max(0.2, s[n - 1].t - s[0].t);
    return {
      sp, maxSp,
      jit: jn ? jit / jn / Math.PI : 0,
      freq: flips / (2 * dur),
      amp: Math.hypot(maxx - minx, maxy - miny),
      netY: sy / (path + 1e-6), netX: sx / (path + 1e-6),
      burst: maxSp / (sp + 1e-6),
      dir: ((Math.atan2(-sy, sx) * 180) / Math.PI + 360) % 360, // 数学方向：0°=右，90°=上
      axis: (((-ang * 180) / Math.PI) + 180) % 180,
      dx: sx, dy: sy, dur,
    };
  }

  /* 两条速度序列的余弦相似度（取末尾对齐） */
  function velocitySync(a, b, len) {
    const n = Math.min(a.length, b.length, len);
    if (n < 6) return 0;
    let dot = 0, na = 0, nb = 0;
    for (let k = 1; k <= n; k++) {
      const p = a[a.length - k], q = b[b.length - k];
      dot += p.vx * q.vx + p.vy * q.vy; na += p.vx * p.vx + p.vy * p.vy; nb += q.vx * q.vx + q.vy * q.vy;
    }
    return na > 1e-6 && nb > 1e-6 ? dot / Math.sqrt(na * nb) : 0;
  }

  /* 运动类别打分 —— 这里的类别本身只是运动学描述；情绪词在 lexicon.js 中被「附加」上去 */
  const CATEGORIES = ['still', 'tremble', 'sway', 'droop', 'reach', 'startle', 'respond'];
  function scoreCategories(f, sync, sens) {
    const T = { still: 8 / sens, move: 15 / sens, ampMid: 20 / sens, ampBig: 70 / sens };
    const mv = clamp01((f.sp - T.still) / T.move);
    return {
      still: clamp01(1 - f.sp / T.still),
      tremble: clamp01((f.jit - 0.12) / 0.2) * mv * clamp01(1 - f.amp / T.ampBig) * 1.1,
      sway: Math.max(0.15 * mv, clamp01(f.freq / 1.2) * clamp01(f.amp / T.ampMid) * mv * (1 - 0.5 * clamp01((f.jit - 0.5) / 0.3))),
      droop: clamp01(f.netY * 2) * mv,
      reach: clamp01(-f.netY * 2) * mv,
      startle: clamp01((f.burst - 2.5) / 2) * mv,
      respond: clamp01((sync - 0.75) * 4) * mv,
    };
  }

  root.Vision = { Probe, estimateShift, updateHeat, renderHeat, trackPoint, seedPoints, computeFeatures, velocitySync, scoreCategories, CATEGORIES, clamp01 };
  if (typeof module !== 'undefined') module.exports = root.Vision;
})(typeof window !== 'undefined' ? window : globalThis);
