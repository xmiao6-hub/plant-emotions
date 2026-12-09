/* =========================================================================
   ENCYCLOPEDIA — sketch.js  (p5.js global mode)
   以「客观档案系统」观看植物：追踪 → 轨迹 → 时间残影 → 文字标注。
   投射系数 P 随观看时间增长，标注语言从测量滑向情绪；数据本身不变。
   ========================================================================= */
'use strict';

const CFG = window.CONFIG;
const LEX = window.LEXICON;
const V = window.Vision;

/* ---------- 色彩 / 字体 ---------- */
const C = {
  /* 文字只用蓝色与银白色（带发光） */
  bg: [11, 12, 14], paper: [226, 232, 242], dim: [140, 152, 168], faint: [46, 52, 62],
  cool: [132, 186, 255], ink: [92, 168, 255], amber: [178, 205, 238], track: [120, 190, 255],
};
/* 发光：文字与界面线条带柔和的蓝色光晕；绘制影像前关闭 */
function glowOn(col = C.cool, blur = 3, a = 0.3) {
  if (!CFG.textGlow) { glowOff(); return; }   // 逐帧文字发光很耗资源，默认关闭（情绪词仍有轻微光晕）
  drawingContext.shadowColor = `rgba(${col[0]},${col[1]},${col[2]},${a})`;
  drawingContext.shadowBlur = blur;
}
function glowOff() { drawingContext.shadowBlur = 0; drawingContext.shadowColor = 'rgba(0,0,0,0)'; }
/* 字体：正文用书籍衬线体（档案 / 图鉴的气质），只有测量数字用等宽字体 */
const FONT = '"EB Garamond","Cormorant Garamond",Georgia,"Times New Roman","Songti SC","Noto Serif CJK SC",serif';
const MONO = '"JetBrains Mono","IBM Plex Mono","SFMono-Regular",Menlo,Consolas,"PingFang SC","Noto Sans CJK SC",monospace';
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = V.clamp01;
const smooth = (t, a, b) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const tid = (id) => 'T-' + String(id).padStart(3, '0');
const fmtT = (s) => { const m = Math.floor(s / 60), r = s - m * 60; return String(m).padStart(2, '0') + ':' + r.toFixed(1).padStart(4, '0'); };
const sgn = (v, d = 1) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d);

/* ---------- 状态 ---------- */
let specimens = [];
let cur = null;                  // 当前样本 {idx, spec, video, w, h, ready, error}
const probe = new V.Probe();
let echoCv, echoCtx, tmpCv, tmpCtx, heatCv, heatCtx, heatImg, slitCv, slitCtx;
let trackers = [], ghosts = [], nextId = 1, lostCount = 0;
let started = false, paused = false;
let clock = 0, specClock = 0, vclock = 0, vframe = 0;
let lastMs = 0, lastVideoTime = -1, loopCount = 0;
let stab = { x: 0, y: 0 }, gShift = { x: 0, y: 0 };
let P = 0, phase = 0, lastPhase = -1;
let energyHist = [], E = 0, Emax = 1e-3;
let logs = [], logTimer = 1.5;
let stats = freshStats();
let audit = { active: false, t: 0, wait: 0, n: 0 };
let vp = { x: 0, y: 0, w: 1, h: 1 }, panel = { x: 0, y: 0, w: 0, h: 0 };
let showUI = true, hovered = null, totalGaze = 0;
let toast = { text: '', t: 0 };
let dropActive = false;
let placed = [];
let pageBlocked = false;                              // 浏览器禁止读取视频像素时为 true
let needFolder = false;                               // 仅当打包的 .js 数据文件缺失、又是直接双击打开时，才请观众选择文件夹
let media = { total: 0, done: 0, finished: false, startable: false };
let loadQueue = [], pendingOpen = -1;
/* 让某个样本优先载入 */
function prioritize(i) { const k = loadQueue.indexOf(i); if (k > 0) { loadQueue.splice(k, 1); loadQueue.unshift(i); } }
/* 展示流程：index（全部样本陈列）→ single（逐个播放）→ … → index */
let mode = 'index', modeClock = 0, transit = null, navBtns = [], indexCells = [], hoverCell = -1;
let area = { x: 0, y: 0, w: 1, h: 1 };
let cov = { g: null, gw: 0, gh: 0, cw: 1, ch: 1 };
let maskCv, maskCtx, subjCv, subjCtx;   // 主体植物遮罩：植物处保持清晰，效果只出现在背景
/* 实验影像：帧环形缓冲 / 定格 / 闪烁 */
let ring = [], ringHead = -1, ringCount = 0;
let gradeCv, gradeCtx, gradeImg = null, grade = { lo: 0, hi: 255, pal: null, palName: '' }, flickV = 1;
let holdCv, holdCtx, hold = null, flash = 0, grainCv, grainPat = null, vig = null;

function freshStats() {
  return [0, 1, 2, 3].map(() => ({ e: 0, n: 0, w: 0, conf: 0, cn: 0 }));
}

/* =========================================================================
   p5 生命周期
   ========================================================================= */
function setup() {
  pixelDensity(CFG.pixelDensity || Math.min(2, displayDensity()));
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.elt.id = 'stage';
  textFont(FONT);
  specimens = (window.SPECIMENS || []).map((s) => Object.assign({}, s));

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  [echoCv, echoCtx] = mk(4, 4); [tmpCv, tmpCtx] = mk(4, 4); [heatCv, heatCtx] = mk(4, 4);
  [slitCv, slitCtx] = mk(300, 90);
  [holdCv, holdCtx] = mk(4, 4);
  [maskCv, maskCtx] = mk(4, 4); [subjCv, subjCtx] = mk(4, 4);
  gradeCv = document.createElement('canvas'); gradeCv.width = gradeCv.height = 4;
  gradeCtx = gradeCv.getContext('2d');   // 不设 willReadFrequently：保持在显卡上，滤镜由显卡完成
  [grainCv] = mk(256, 256);
  { const g = grainCv.getContext('2d'), im = g.createImageData(256, 256);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0); }

  GUI.build(window.CONFIG_SCHEMA, CFG, {
    onChange: onParamChange, onImport: importFiles, onExport: exportParams,
    onReset: () => { resetCycle('MANUAL RESET'); },
  });
  setupDrop();
  layout();
  loadTitleFont();   // 先载入标题字体；视频等标题写完再载入，书写动画不会被卡住
  mode = 'index'; modeClock = 0;
  lastMs = millis();
}

function draw() {
  const now = millis();
  const dt = Math.min(0.1, (now - lastMs) / 1000);
  lastMs = now;
  glowOff();
  background(...C.bg);
  layout();
  if (EXT.model && EXT.model.cv.isConnected && EXT.layerShown < frameCount - 1) EXT.model.cv.style.display = 'none';

  if (started && !paused) {
    specClock += dt; modeClock += dt;
    // 互动 1：有人在看，情绪才累积；没人看时，投射系数回落，标注退回测量
    if (OBS.state === 'on' && CFG.presenceDrivesProjection && CFG.projectionMode === 'auto') {
      if (OBS.present) clock += dt; else clock = Math.max(0, clock - dt * CFG.absentDecay);
    } else clock += dt;
  }
  updateObserver(dt);
  if (!media.begun && ((TITLE.ready && TITLE.done > 0.2) || millis() > 9000)) { media.begun = true; loadMedia(); }
  if (OBS.state === 'on') OBS.amt += ((OBS.present ? 1 : 0) - OBS.amt) * Math.min(1, dt * (OBS.present ? 2.5 : 1.2)); else OBS.amt = 1;
  flash = Math.max(0, flash - dt);
  if (transit) { transit.t += dt; if (transit.t >= transit.dur) transit = null; }
  updateProjection(dt);
  syncPlayback();

  if (VIS.stage !== 'off') updateVisitor(dt);
  if (mode === 'visitor') {
    hovered = null;
    drawVisitorSetup();
  } else if (mode === 'index') {
    updateThumbs();
    hovered = null;
    drawIndex();
  } else {
    if (cur && cur.ready && started && !pageBlocked) { try { processVideo(); } catch (e) { if (e.name === 'SecurityError') pageBlocked = true; else throw e; } }
    updateAttention(dt);
    drawViewport();
    glowOn();
    if (showUI && !transit && cur && cur.ready) drawSideInfo();
  }
  if (started && !paused && mode === 'single') updateLog(dt);
  else if (started && !paused) for (const l of logs) l.shown = Math.min(l.text.length, l.shown + dt * CFG.typeSpeed);

  glowOn();
  if (showUI) {
    drawHeader();
    drawNav();
    if (CFG.showPanel && mode === 'single') drawPanel(dt);
    drawFooter();
  }
  drawAudit();
  drawToast(dt);
  if (dropActive) drawDropHint();
  if (!started) drawIntro();
  if (pageBlocked && !needFolder) drawBlockedNote();   // 不再挡住整个作品：视频照常播放，只在底部提示

  /* 自动播放序列 */
  if (started && !paused && CFG.autoSequence && !audit.active && !transit && specimens.length && (media.startable || media.finished) && VIS.stage === 'off') {
    if (mode === 'index' && modeClock > CFG.indexSeconds * 0.5 && IDX.target == null && !IDX.scrolled) { scrollToCell(nextSeq()); IDX.scrolled = true; }
    if (mode === 'index' && modeClock > CFG.indexSeconds) { IDX.scrolled = false; openSpecimen(nextSeq()); }
    else if (mode === 'single' && CFG.specimenSeconds > 0 && specClock > CFG.specimenSeconds) {
      if (cur.idx >= specimens.length - 1) goIndex(); else openSpecimen(cur.idx + 1);
    }
  }
}
let seqIdx = 0;
let IDX = { y: 0, max: 0, target: null, G: null, cols: 1, rowH: 1 };   // 陈列页滚动
function mouseWheel(e) {
  if (mode !== 'index' || !started) return;
  IDX.target = null; IDX.y = Math.max(0, Math.min(IDX.max, IDX.y + e.delta));
  return false;
}
/* 自动播放时，把下一个要打开的样本滚到画面中 */
function scrollToCell(i) {
  if (!IDX.G) return;
  const row = Math.floor(i / IDX.cols);
  IDX.target = Math.max(0, Math.min(IDX.max, row * IDX.rowH - IDX.G.h * 0.25));
}
function nextSeq() { const i = seqIdx % specimens.length; return i; }

function windowResized() { resizeCanvas(windowWidth, windowHeight); }

/* =========================================================================
   布局
   ========================================================================= */
function layout() {
  const m = 22, head = 46, foot = 58;
  const panelOn = showUI && CFG.showPanel && mode === 'single';   // 陈列页不显示档案面板
  const pw = panelOn ? Math.max(290, Math.min(440, width * 0.3)) : 0;
  let ax, ay, aw, ah;
  if (showUI) { ax = m; ay = head + 30; aw = width - pw - m * 2 - (pw ? m : 0); ah = height - head - foot - 30; }
  else { ax = 0; ay = 0; aw = width; ah = height; }
  const aspect = cur && cur.ready ? cur.w / cur.h : 9 / 16;
  let w = aw, h = w / aspect;
  if (h > ah) { h = ah; w = h * aspect; }
  // 横向画面（游客植物的镜头、录像）：两侧留出空白，放左下角的摄像头画面和标注
  if (showUI && mode === 'single' && aspect > 1) { const side = Math.max(250, aw * 0.18); if (w > aw - 2 * side) { w = aw - 2 * side; h = w / aspect; } }
  vp = { x: ax + (aw - w) / 2, y: ay + (ah - h) / 2, w, h };
  area = { x: ax, y: ay, w: aw, h: ah };
  infoRects = mode === 'single' && showUI && !(CFG.showPanel) ? sideInfoRects() : [];
  panel = { x: width - pw - m, y: head, w: pw, h: height - head - foot };
}

/* =========================================================================
   样本加载
   ========================================================================= */
/* 所有样本一开始就载入：在 index 页面同时陈列 */
function prepareSpecimen(sp, i) {
  sp.idx = i;
  sp.short = (sp.note || sp.name).split('·')[0].trim();
  const el = document.createElement('video');
  el.muted = true; el.loop = true; el.playsInline = true; el.preload = 'auto';
  el.setAttribute('playsinline', ''); el.setAttribute('muted', '');
  el.className = 'hidden-video';
  document.body.appendChild(el);
  sp.el = el; sp.ready = false; sp.error = null; sp.want = false; sp.lastT = -1;
  sp.thumbCv = document.createElement('canvas'); sp.thumbCv.width = sp.thumbCv.height = 4;
  sp.thumbCtx = sp.thumbCv.getContext('2d', { willReadFrequently: true });
  sp.gs = { lo: 0, hi: 255, init: false };
  if (sp.visitorRec) {                       // 浏览器录下的 webm 没有时长信息：先跳到末尾让浏览器算出时长，再回到开头，循环播放才正常
    el.addEventListener('loadedmetadata', () => {
      if (el.duration === Infinity || isNaN(el.duration)) {
        const fix = () => { if (el.duration !== Infinity) { el.removeEventListener('timeupdate', fix); el.currentTime = 0; } };
        el.addEventListener('timeupdate', fix); el.currentTime = 1e101;
      }
    }, { once: true });
  }
  el.addEventListener('loadeddata', () => {
    sp.ready = true; sp.w = el.videoWidth; sp.h = el.videoHeight;
    sp.thumbCv.width = CFG.thumbResolution; sp.thumbCv.height = Math.round(CFG.thumbResolution * sp.h / sp.w);
    if (cur && cur.spec === sp && !cur.ready) onVideoReady(cur);
  }, { once: true });
  el.addEventListener('error', () => {
    sp.error = 'CANNOT DECODE THIS VIDEO. iPhone .MOV files are usually HEVC, which Chrome / Firefox may not play. Convert to H.264 MP4 with tools/convert.sh.';
    if (cur && cur.spec === sp) cur.error = sp.error;
  });
  el.src = sp.file;
}

/* 打开单个样本（自动序列或鼠标点击） */
function openSpecimen(i, fromRect) {
  if (!specimens.length) return;
  if (VIS.stage !== 'off') endVisitor(true);
  i = ((i % specimens.length) + specimens.length) % specimens.length;
  const spec = specimens[i];
  if (!spec.el) { prioritize(i); pendingOpen = i; return; }
  const from = fromRect === false ? null : (fromRect || (indexCells[i] && indexCells[i].r) || null);   // false = 不做放大动画
  const c = { idx: i, spec, video: spec.el, w: 0, h: 0, ready: false, error: spec.error };
  cur = c; mode = 'single'; modeClock = 0; specClock = 0; seqIdx = i + 1;
  hovered = null;
  try { spec.el.currentTime = 0; } catch (e) { /* 尚未载入 */ }
  if (from) { try { gradeInto(spec.el, spec.thumbCv, spec.thumbCtx, spec.gs, CFG.indexPalette, CFG.indexColor); } catch (e) { /* 尚未载入 */ } transit = { from, t: 0, dur: 0.8 }; }
  if (CFG.fxEnabled) flash = 0.2;
  if (spec.ready) onVideoReady(c);
}
function loadSpecimen(i) { openSpecimen(i); }

function goIndex() {
  if (VIS.stage !== 'off') endVisitor(true);
  mode = 'index'; modeClock = 0; hovered = null; transit = null;
  if (cur && cur.idx >= specimens.length - 1) seqIdx = 0;
  if (cur && cur.idx < 0) cur = null;
  if (CFG.fxEnabled) flash = 0.2;
  addLog('Returned to index of specimens', 'sys');
}

/* 只有可见的视频在播放：index 时全部播放，single 时只播放当前样本 */
function syncPlayback() {
  for (const sp of specimens) {
    if (!sp.el) continue;
    const want = started && !paused && ((mode === 'index' && sp.visible !== false) || (mode === 'single' && cur && cur.spec === sp));
    if (want !== sp.want) {
      sp.want = want;
      if (want) sp.el.play().catch(() => {}); else sp.el.pause();
    }
    if (mode === 'index' && sp.el.playbackRate !== CFG.playbackRate) sp.el.playbackRate = CFG.playbackRate;
    // 声音：陈列页全部静音；打开单个样本时，它自己的原声渐入
    const audible = CFG.sound && want && mode === 'single' && cur && cur.spec === sp && !transit;
    if (audible) {
      if (sp.el.muted) { sp.el.muted = false; sp.el.volume = 0; }
      sp.el.volume = Math.min(CFG.soundVolume, sp.el.volume + 0.012);
    } else if (!sp.el.muted) {
      sp.el.volume = Math.max(0, sp.el.volume - 0.05);
      if (sp.el.volume <= 0.001) sp.el.muted = true;
    }
  }
}
let thumbRR = 0, sampCv = null, sampCtx = null;
/* 浏览器是否真的支持画布滤镜（Safari 不支持 ctx.filter）：画一个红点加黑白滤镜，读回来检查 */
const FILTER_OK = (() => {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 2;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.filter = 'grayscale(1)'; x.fillStyle = '#f00'; x.fillRect(0, 0, 2, 2);
    const d = x.getImageData(0, 0, 1, 1).data;
    return Math.abs(d[0] - d[1]) < 20;
  } catch (e) { return false; }
})();
/* 不支持滤镜时的替代：用所有浏览器都支持的混合模式做去色、暖色与曝光 */
function gradeComposite(ctx, x, y, w, h, sat, tint, bright) {
  ctx.save();
  if (sat < 0.999) { ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = 1 - sat; ctx.fillStyle = '#808080'; ctx.fillRect(x, y, w, h); }
  if (tint > 0) { ctx.globalCompositeOperation = 'color'; ctx.globalAlpha = tint * 0.6; ctx.fillStyle = 'rgb(205,180,140)'; ctx.fillRect(x, y, w, h); }
  if (bright > 1.01) { ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = Math.min(0.6, (bright - 1) * 0.6); ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, h); }
  else if (bright < 0.99) { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 1; const v = Math.round(255 * bright); ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(x, y, w, h); }
  ctx.restore();
}
/* 统一曝光：每帧只取一个视频的极小样本（12×20 像素）测平均亮度，换算成滤镜的亮度系数 */
function updateThumbs() {
  const n = specimens.length; if (!n) return;
  if (!sampCv) { sampCv = document.createElement('canvas'); sampCv.width = 12; sampCv.height = 20; sampCtx = sampCv.getContext('2d', { willReadFrequently: true }); }
  for (let k = 0; k < n; k++) {
    const sp = specimens[(thumbRR + k) % n];
    if (!sp.ready || sp.el.readyState < 2 || sp.visible === false) continue;
    if (millis() - (sp.lastSample || -1e9) < 1500) continue;
    sp.lastSample = millis();
    sampCtx.drawImage(sp.el, 0, 0, 12, 20);
    const d = sampCtx.getImageData(0, 0, 12, 20).data; let m = 0;
    for (let i = 0; i < d.length; i += 4) m += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    m /= (d.length / 4) * 255;
    const target = Math.max(0.65, Math.min(1.7, CFG.indexMidtone / Math.max(0.05, m)));
    sp.bright = sp.bright ? sp.bright + (target - sp.bright) * 0.5 : target;
    break;
  }
  thumbRR = (thumbRR + 1) % n;
}

function onVideoReady(c) {
  if (c !== cur) return;
  c.w = c.video.videoWidth; c.h = c.video.videoHeight; c.error = null;
  probe.setup(c.w, c.h, CFG.probeWidth);
  echoCv.width = CFG.echoResolution; echoCv.height = Math.round(CFG.echoResolution * c.h / c.w);
  tmpCv.width = echoCv.width; tmpCv.height = echoCv.height;
  holdCv.width = echoCv.width; holdCv.height = echoCv.height; hold = null;
  gradeCv.width = CFG.gradeResolution; gradeCv.height = Math.round(CFG.gradeResolution * c.h / c.w); gradeImg = null;
  grade.lo = 0; grade.hi = 255; grade.init = false;
  subjCv.width = gradeCv.width; subjCv.height = gradeCv.height;
  ring = [];
  for (let i = 0; i < CFG.timeBuffer; i++) { const cv = document.createElement('canvas'); cv.width = echoCv.width; cv.height = echoCv.height; ring.push(cv); }
  ringHead = -1; ringCount = 0;
  heatCv.width = probe.w; heatCv.height = probe.h;
  heatImg = heatCtx.createImageData(probe.w, probe.h);
  slitCtx.fillStyle = rgba(C.bg); slitCtx.fillRect(0, 0, slitCv.width, slitCv.height);
  trackers = []; ghosts = []; stab = { x: 0, y: 0 }; cov = { g: null, gw: 0, gh: 0, cw: 1, ch: 1 };
  lastVideoTime = -1; loopCount = 0; energyHist = []; Emax = 1e-3;
  c.ready = true;
  applyRate();
  addLog(`Specimen opened: ${c.spec.short} · ${c.spec.name}`, 'sys');
}

function applyRate() {
  if (!cur || !cur.video) return;
  const r = CFG.playbackRate * (1 - CFG.slowWithProjection * P);
  if (cur.spec.visitor) return;
  try { cur.video.playbackRate = Math.max(0.0625, r); } catch (e) { /* 实时画面 */ }
}

/* =========================================================================
   影像处理：每个新视频帧执行一次
   ========================================================================= */
function processVideo() {
  const el = cur.video;
  const t = el.currentTime;
  if (t === lastVideoTime || el.readyState < 2) return;
  const vdt = t - lastVideoTime;

  if (lastVideoTime < 0 || vdt < 0 || vdt > 0.5) {         // 首帧 / 循环 / 跳转
    probe.grab(el); probe.syncPrev();
    if (lastVideoTime >= 0 && vdt < 0) { loopCount++; addLog(`Specimen loop ${loopCount} · trails retained`, 'sys'); }
    lastVideoTime = t;
    if (!trackers.length) seedTrackers(CFG.trackerCount);
    gradeFrame(el);
    resetEcho(gradeCv); pushRing(gradeCv);
    return;
  }
  lastVideoTime = t; vclock += vdt; vframe++;
  probe.grab(el);
  gradeFrame(el);

  /* 1 相机位移 */
  const g = CFG.compensateCamera ? V.estimateShift(probe, CFG.cameraSearch, 3) : { x: 0, y: 0 };
  gShift = g;

  /* 2 运动残留 / 能量 */
  E = V.updateHeat(probe, g, CFG.motionThreshold, CFG.heatDecay);
  Emax = Math.max(Emax * 0.998, E, 1e-3);
  energyHist.push({ e: E, p: P }); if (energyHist.length > 360) energyHist.shift();
  stats[phase].e += E; stats[phase].n++;
  V.renderHeat(probe, heatImg, CFG.heatGain, C.paper);
  heatCtx.putImageData(heatImg, 0, 0);

  /* 3 旧轨迹跟随场景移动 */
  if (g.x || g.y) for (const tr of trackers.concat(ghosts)) for (const p of tr.hist) { p.x += g.x; p.y += g.y; }

  /* 4 时间残影 */
  updateEcho(gradeCv, g);

  pushRing(gradeCv);
  /* 定格 HOLD：画面偶尔停住，而追踪与标注继续 */
  if (hold) { hold.t -= vdt; if (hold.t <= 0) hold = null; }
  else if (CFG.fxEnabled && Math.random() < vdt * CFG.holdRate * smooth(P, 0.2, 0.45)) {
    holdCtx.drawImage(gradeCv, 0, 0, holdCv.width, holdCv.height);
    hold = { t: 0.35 + Math.random() * 0.9, f: vframe };
  }

  /* 5 显示稳定 */
  const s = vp.w / probe.w;
  if (CFG.stabilize) { stab.x = (stab.x + g.x * s) * CFG.stabilizeDecay; stab.y = (stab.y + g.y * s) * CFG.stabilizeDecay; }
  else { stab.x = 0; stab.y = 0; }

  /* 6 追踪 */
  const ref = 1080 / Math.min(probe.w, probe.h);    // 探针像素 → 1080p 参考像素
  const dead = [];
  for (const tr of trackers) {
    const r = V.trackPoint(probe, tr.x, tr.y, g, CFG.searchRadius, CFG.patchRadius);
    const tooOld = CFG.maxLife > 0 && clock - tr.born > CFG.maxLife && !tr.manual && tr.attn < 0.5;
    if (!r || r.err > CFG.lostThreshold || (r.tex < CFG.minTexture && !tr.manual) || tooOld) { dead.push(tr); continue; }
    tr.x += g.x + r.lx; tr.y += g.y + r.ly;
    const lx = r.lx * ref, ly = r.ly * ref;
    tr.lx += lx; tr.ly += ly;
    tr.samples.push({ vx: lx / vdt, vy: ly / vdt, lx: tr.lx, ly: tr.ly, t: vclock });
    while (tr.samples.length > 2 && vclock - tr.samples[0].t > CFG.windowSec) tr.samples.shift();
    tr.hist.push({ x: tr.x, y: tr.y, f: vframe });
    while (tr.hist.length > CFG.trailLength) tr.hist.shift();
  }
  if (cur && cur.spec.visitor) for (const tr of trackers) if (!tr.manual && !plantAtProbe(tr.x, tr.y) && !dead.includes(tr)) dead.push(tr);
  for (const tr of dead) {
    trackers.splice(trackers.indexOf(tr), 1);
    tr.fade = 1; ghosts.push(tr); lostCount++;
  }
  for (const gh of ghosts) gh.fade -= 0.008;
  ghosts = ghosts.filter((gh) => gh.fade > 0);
  const need = CFG.trackerCount - trackers.filter((t) => !t.manual).length;
  if (need > 0 && vframe % (cur.spec.visitor ? 2 : 6) === 0) seedTrackers(Math.min(need, cur.spec.visitor ? 6 : 3));

  /* 7 特征 & 分类 */
  for (const tr of trackers) { const f = V.computeFeatures(tr.samples); if (f) tr.f = f; }
  for (const tr of trackers) {
    if (!tr.f) continue;
    let nb = null, bd = Infinity;
    for (const o of trackers) { if (o === tr) continue; const d = (o.x - tr.x) ** 2 + (o.y - tr.y) ** 2; if (d < bd) { bd = d; nb = o; } }
    tr.nb = nb && bd < 40 * 40 ? nb : null;
    tr.sync = tr.nb ? V.velocitySync(tr.samples, tr.nb.samples, 40) : 0;
    classify(tr, vdt);
  }

  /* 8 时间切片 / 植物覆盖图（标注避开植物） */
  updateSlit();
  if (vframe % 6 === 0 || !cov.g) updateCoverage();
}

function seedTrackers(n) {
  const pts = V.seedPoints(probe, trackers, n, {
    margin: CFG.searchRadius + CFG.patchRadius + CFG.cameraSearch + 3,
    minEigen: CFG.minEigen, bias: CFG.seedMotionBias, minDist: 14,
  });
  for (const p of pts) { if (cur && cur.spec.visitor && !plantAtProbe(p.x, p.y)) continue; trackers.push(newTracker(p.x, p.y, false)); }
}
/* 游客植物：追踪点只能落在主体植物上 */
function plantAtProbe(px, py) { return VIS.main ? plantAt(px / probe.w, py / probe.h, true) : true; }

function newTracker(x, y, manual) {
  return {
    id: nextId++, x, y, manual, lx: 0, ly: 0, hist: [], samples: [], f: null,
    scores: null, cat: 'still', cand: null, candT: 0, attn: 0, born: clock,
    k: Math.floor(Math.random() * 3), randCat: V.CATEGORIES[Math.floor(Math.random() * V.CATEGORIES.length)],
    labelHist: [], lastEmo: null, nb: null, sync: 0,
  };
}

function classify(tr, dt) {
  const sc = V.scoreCategories(tr.f, tr.sync, CFG.sensitivity);
  const first = !tr.scores;
  tr.scores = sc;
  let best = tr.cat, bs = -1;
  for (const k in sc) if (sc[k] > bs) { bs = sc[k]; best = k; }
  if (first) { tr.cat = best; return; }
  if (best === tr.cat) { tr.cand = null; return; }
  if (best !== tr.cand) { tr.cand = best; tr.candT = 0; }
  tr.candT += dt;
  if (tr.candT > 0.8 && sc[best] > (sc[tr.cat] || 0) + 0.12) { tr.cat = best; tr.cand = null; }
}

const catOf = (tr) => (CFG.randomBasis ? tr.randCat : tr.cat);
const projFor = (tr) => clamp01(P + CFG.gazeGain * (1 - Math.exp(-tr.attn / 4)));
const confFor = (tr) => Math.min(0.99, 0.22 + 0.72 * projFor(tr) + 0.04 * Math.sin(clock * 0.7 + tr.id));

/* ---------- 植物覆盖图：纹理越密的地方越可能是植物，标注要避开 ---------- */
function updateCoverage() {
  const { w, h, cur: px } = probe;
  const gw = 18, gh = Math.max(4, Math.round(gw * h / w)), cw = w / gw, ch = h / gh;
  const g = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    let sum = 0, n = 0;
    const x0 = Math.max(1, Math.floor(gx * cw)), x1 = Math.min(w - 1, Math.floor((gx + 1) * cw));
    const y0 = Math.max(1, Math.floor(gy * ch)), y1 = Math.min(h - 1, Math.floor((gy + 1) * ch));
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
      const i = y * w + x; sum += Math.abs(px[i + 1] - px[i - 1]) + Math.abs(px[i + w] - px[i - w]); n++;
    }
    g[gy * gw + gx] = n ? sum / n : 0;
  }
  const sorted = Array.from(g).sort((a, b) => a - b), pmax = Math.max(1, sorted[Math.floor(sorted.length * 0.85)]);
  for (let i = 0; i < g.length; i++) g[i] = clamp01((g[i] - 0.15 * pmax) / (0.7 * pmax));
  cov = { g, gw, gh, cw, ch };
  // 遮罩：覆盖率高（植物）→ 不透明
  maskCv.width = gw; maskCv.height = gh;
  const im = maskCtx.createImageData(gw, gh);
  for (let i = 0; i < g.length; i++) {
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255;
    im.data[i * 4 + 3] = 255 * smooth(g[i], CFG.subjectLow, CFG.subjectHigh);
  }
  maskCtx.putImageData(im, 0, 0);
}
/* 一个屏幕矩形内的植物覆盖率（0–1）；画面以外为 0 */
function coverageAt(rx, ry, rw, rh) {
  if (!cov.g) return 0;
  const s = vp.w / probe.w, ox = vp.x - stab.x, oy = vp.y - stab.y;
  const px0 = (rx - ox) / s, py0 = (ry - oy) / s, px1 = (rx + rw - ox) / s, py1 = (ry + rh - oy) / s;
  const gx0 = Math.max(0, Math.floor(px0 / cov.cw)), gx1 = Math.min(cov.gw - 1, Math.floor(px1 / cov.cw));
  const gy0 = Math.max(0, Math.floor(py0 / cov.ch)), gy1 = Math.min(cov.gh - 1, Math.floor(py1 / cov.ch));
  let acc = 0;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
    const ix = Math.max(0, Math.min(px1, (gx + 1) * cov.cw) - Math.max(px0, gx * cov.cw));
    const iy = Math.max(0, Math.min(py1, (gy + 1) * cov.ch) - Math.max(py0, gy * cov.ch));
    acc += ix * iy * cov.g[gy * cov.gw + gx];
  }
  return acc / Math.max(1e-6, (px1 - px0) * (py1 - py0));
}

/* ---------- 时间残影 / 切片 ---------- */
function resetEcho(el) {
  echoCtx.globalAlpha = 1; echoCtx.globalCompositeOperation = 'source-over';
  echoCtx.drawImage(el, 0, 0, echoCv.width, echoCv.height);
}
function updateEcho(el, g) {
  const k = echoCv.width / probe.w;
  if (g.x || g.y) {
    tmpCtx.clearRect(0, 0, tmpCv.width, tmpCv.height); tmpCtx.drawImage(echoCv, 0, 0);
    echoCtx.globalAlpha = 1; echoCtx.drawImage(el, 0, 0, echoCv.width, echoCv.height);
    echoCtx.drawImage(tmpCv, g.x * k, g.y * k);
  }
  echoCtx.globalAlpha = CFG.echoAccum;
  echoCtx.drawImage(el, 0, 0, echoCv.width, echoCv.height);
  echoCtx.globalAlpha = 1;
}
function updateSlit() {
  const W = slitCv.width, H = slitCv.height;
  slitCtx.drawImage(slitCv, -1, 0);
  const col = Math.floor(gradeCv.width * 0.5);
  slitCtx.drawImage(gradeCv, col, 0, 1, gradeCv.height, W - 1, 0, 1, H);
}

/* =========================================================================
   投射系数 / 阶段 / 复核
   ========================================================================= */
function updateProjection(dt) {
  P = CFG.projectionMode === 'auto' ? clamp01(clock / CFG.driftSeconds) : clamp01(CFG.projection);
  phase = Math.min(3, Math.floor(P * 4));
  if (phase !== lastPhase && started) {
    addLog(`Entering phase: ${LEX.phases[phase]}`, 'sys');
    if (lastPhase >= 0 && CFG.fxEnabled) flash = 0.3;
    if (phase >= 2 && CFG.slowWithProjection > 0) addLog(`Playback rate adjusted to ${(CFG.playbackRate * (1 - CFG.slowWithProjection * P)).toFixed(2)}×`, 'sys');
    lastPhase = phase;
  }
  if (mode === 'single' && cur && cur.ready && frameCount % 30 === 0) applyRate();
  if (!started || paused) return;
  if (P >= 1 && !audit.active) { audit.wait += dt; if (audit.wait > CFG.auditDelay) startAudit(); }
  if (audit.active) { audit.t += dt; if (audit.t > CFG.auditSeconds) endAudit(); }
}
function startAudit() {
  audit.active = true; audit.t = 0; audit.wait = 0; audit.n++;
  audit.snap = auditSnapshot();
  addLog(`AUDIT #${audit.n} initiated`, 'sys');
}
function endAudit() {
  audit.active = false; audit.t = 0;
  if (CFG.cycle && CFG.projectionMode === 'auto') resetCycle('NEW OBSERVATION CYCLE');
}
function resetCycle(msg) {
  clock = 0; stats = freshStats(); audit.active = false; audit.wait = 0; lastPhase = -1;
  for (const tr of trackers) tr.attn = 0;
  addLog(msg, 'sys');
}
function auditSnapshot() {
  const es = stats.map((s) => (s.n ? (s.e / s.n) : null));
  const valid = es.filter((v) => v != null);
  const lo = Math.min(...valid), hi = Math.max(...valid);
  const dE = valid.length > 1 ? (hi - lo) / Math.max(1e-6, (hi + lo) / 2) : 0;
  return {
    es, dE,
    words: stats.map((s) => s.w),
    conf: stats.map((s) => (s.cn ? s.conf / s.cn : null)),
  };
}

/* =========================================================================
   注视（鼠标悬停）
   ========================================================================= */
function updateAttention(dt) {
  hovered = null;
  if (!started || !cur || !cur.ready) return;
  const s = vp.w / probe.w, ox = vp.x - stab.x, oy = vp.y - stab.y;
  let bd = 28 * 28;
  for (const tr of trackers) {
    const d = (ox + tr.x * s - mouseX) ** 2 + (oy + tr.y * s - mouseY) ** 2;
    if (d < bd) { bd = d; hovered = tr; }
  }
  for (const tr of trackers) {
    if (tr === hovered) { tr.attn += dt; totalGaze += dt; }
    else tr.attn *= Math.exp(-dt / CFG.gazeDecay);
  }
}

/* =========================================================================
   档案日志：语言随 P 漂移
   ========================================================================= */
function addLog(text, kind) {
  logs.push({ ts: clock, text, kind, shown: 0, lines: null, lw: 0 });
  if (logs.length > 80) logs.shift();
}

function updateLog(dt) {
  for (const l of logs) l.shown = Math.min(l.text.length, l.shown + dt * CFG.typeSpeed);
  logTimer -= dt;
  if (logTimer > 0) return;
  logTimer = CFG.logInterval * (0.7 + Math.random() * 0.6);
  const live = trackers.filter((t) => t.f && t.samples.length > 8);
  if (!live.length) return;

  // 被注视的点更容易被写进档案
  let tr = hovered && hovered.f ? hovered : null;
  if (!tr) {
    let tot = 0; const w = live.map((t) => { const v = 0.2 + t.f.sp / 40 + t.attn * 2; tot += v; return v; });
    let r = Math.random() * tot; tr = live[0];
    for (let i = 0; i < live.length; i++) { r -= w[i]; if (r <= 0) { tr = live[i]; break; } }
  }

  const pt = projFor(tr);
  if (P > 0.5 && Math.random() < CFG.metaRate * (0.5 + P)) {
    if (tr.attn > 2 && Math.random() < 0.5) addLog(tpl(LEX.gazeNote, { id: tid(tr.id), s: tr.attn.toFixed(1) }), 'meta');
    else addLog(LEX.meta[Math.floor(Math.random() * LEX.meta.length)], 'meta');
    return;
  }
  const reg = Math.min(3, Math.max(0, Math.floor((pt + (Math.random() - 0.5) * 0.24) * 4)));
  const L = LEX.categories[catOf(tr)], f = tr.f, id = tid(tr.id);
  const k = tr.k % L.emo.length;
  if (reg === 0) {
    addLog(`${id} displacement Δ(${sgn(f.dx)}, ${sgn(-f.dy)}) px · speed ${f.sp.toFixed(1)} px/s · heading ${f.dir.toFixed(0)}°`, 'data');
  } else if (reg === 1) {
    addLog(`${id} ${L.phys} · ${metricFor(tr)}`, 'desc');
  } else if (reg === 2) {
    addLog(`${id} ${verbFor(tr)}。`, 'interp');
    stats[phase].w++;
  } else {
    const emo = L.emo[k];
    // 若此前曾被标为别的情绪，档案如实记录
    if (tr.lastEmo && tr.lastEmo.emo !== emo && Math.random() < 0.45) {
      const pct = Math.abs(f.sp - tr.lastEmo.sp) / Math.max(1, tr.lastEmo.sp) * 100;
      addLog(tpl(LEX.relabelNote, { id, old: tr.lastEmo.emo, pct: pct.toFixed(0) }), 'meta');
    } else {
      const sent = LEX.emoSentences[Math.floor(Math.random() * LEX.emoSentences.length)];
      addLog(tpl(sent, { id, emo: emo.toLowerCase() }) + `  conf ${confFor(tr).toFixed(2)}`, 'proj');
    }
    tr.lastEmo = { emo, sp: f.sp };
    stats[phase].w++; stats[phase].conf += confFor(tr); stats[phase].cn++;
  }
}
const tpl = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => (o[k] != null ? o[k] : ''));
function verbFor(tr) {
  const L = LEX.categories[catOf(tr)];
  return tpl(L.verb[tr.k % L.verb.length], { nb: tr.nb ? tid(tr.nb.id) : 'its neighbour' });
}
function metricFor(tr) {
  const f = tr.f;
  switch (catOf(tr)) {
    case 'still': return `v ${f.sp.toFixed(1)} px/s`;
    case 'tremble': return `heading variance ${f.jit.toFixed(2)}`;
    case 'sway': return `f ≈ ${f.freq.toFixed(2)} Hz · axis ${f.axis.toFixed(0)}°`;
    case 'droop': case 'reach': return `vertical component ${sgn(-f.netY, 2)}`;
    case 'startle': return `peak ${f.burst.toFixed(1)}× mean`;
    case 'respond': return `correlation ${tr.sync.toFixed(2)}`;
  }
  return '';
}

/* =========================================================================
   绘制：影像区
   ========================================================================= */
function drawViewport() {
  const ctx = drawingContext;
  noFill(); stroke(...C.faint); strokeWeight(1);
  rect(vp.x - 0.5, vp.y - 0.5, vp.w + 1, vp.h + 1);
  textAlign(CENTER, CENTER); noStroke(); textSize(12);
  if (!cur) { fill(...C.dim); text('NO SPECIMEN\nDrop a video file into the window, or register one in config.js', vp.x + vp.w / 2, vp.y + vp.h / 2); return; }
  if (cur.error) { fill(...C.ink); drawWrapped(cur.error, vp.x + 20, vp.y + vp.h / 2 - 30, vp.w - 40, 16); return; }
  if (transit) {                                  // 从陈列页放大到单个样本
    const e = 1 - Math.pow(1 - transit.t / transit.dur, 3), f = transit.from;
    const r = { x: f.x + (vp.x - f.x) * e, y: f.y + (vp.y - f.y) * e, w: f.w + (vp.w - f.w) * e, h: f.h + (vp.h - f.h) * e };
    const src = cur.ready && grade.init ? gradeCv : cur.spec.thumbCv;
    drawingContext.drawImage(src, r.x, r.y, r.w, r.h);
    noFill(); stroke(...C.paper, 160); rect(r.x, r.y, r.w, r.h);
    return;
  }
  if (!cur.ready) { fill(...C.dim); text(`LOADING ${cur.spec.short} …`, vp.x + vp.w / 2, vp.y + vp.h / 2); return; }

  const L = CFG.layers;
  const ox = vp.x - stab.x, oy = vp.y - stab.y;
  ctx.save();
  ctx.beginPath(); ctx.rect(vp.x, vp.y, vp.w, vp.h); ctx.clip();
  const fx = fxLevels();
  const base = hold ? holdCv : gradeCv;
  if (L.video) {
    ctx.globalAlpha = CFG.videoOpacity; ctx.drawImage(base, ox, oy, vp.w, vp.h);
    if (fx.displace > 0.01 && !hold) drawDisplaced(ctx, ox, oy, fx.displace);
  }
  if (L.echo) {
    ctx.globalAlpha = CFG.echoOpacity * obsVis(); ctx.globalCompositeOperation = CFG.echoBlend;
    ctx.drawImage(echoCv, ox, oy, vp.w, vp.h);
  }
  if (fx.strobe > 0.01) {                      // 时序摄影式多重曝光
    ctx.globalCompositeOperation = CFG.strobeBlend;
    for (let j = 1; j <= CFG.strobeCount; j++) {
      ctx.globalAlpha = fx.strobe * 0.55 * (1 - j / (CFG.strobeCount + 1));
      ctx.drawImage(ringFrame(j * CFG.strobeStep), ox, oy, vp.w, vp.h);
    }
  }
  if (CFG.clarity > 0 && L.video) {            // 清晰度：把当前清晰帧重新印回，让植物形态可辨
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = CFG.clarity;
    ctx.drawImage(base, ox, oy, vp.w, vp.h);
  }
  if (fx.diff > 0.01) {                        // 差分：静止沉入黑暗，只有运动发光
    ctx.globalCompositeOperation = 'difference'; ctx.globalAlpha = fx.diff;
    ctx.drawImage(ringFrame(CFG.diffDelay), ox, oy, vp.w, vp.h);
  }
  if (CFG.subjectClarity > 0 && cov.g && L.video) {   // 主体植物：用遮罩把清晰画面印回植物所在区域
    subjCtx.globalCompositeOperation = 'copy'; subjCtx.globalAlpha = 1;
    subjCtx.drawImage(base, 0, 0, subjCv.width, subjCv.height);
    subjCtx.globalCompositeOperation = 'destination-in'; subjCtx.imageSmoothingEnabled = true;
    subjCtx.drawImage(maskCv, 0, 0, subjCv.width, subjCv.height);
    subjCtx.globalCompositeOperation = 'source-over';
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = CFG.subjectClarity;
    ctx.drawImage(subjCv, ox, oy, vp.w, vp.h);
  }
  ctx.filter = 'none'; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  if (L.heat) {
    ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = CFG.heatOpacity; ctx.imageSmoothingEnabled = true;
    ctx.drawImage(heatCv, ox, oy, vp.w, vp.h);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  if (CFG.fxEnabled) drawFilmTexture(ctx);
  if (L.grid) drawGrid();

  const s = vp.w / probe.w;
  push(); translate(ox, oy);
  // 追踪点：只显示当前所在位置的点，不画轨迹，不留下任何残留
  if (L.labels) drawPoints(s);
  pop();
  ctx.restore();
  if (L.labels && !audit.active) drawLabels(s, ox, oy);
  else if (L.labels) drawLabels(s, ox, oy);

  // 视频内时间码
  glowOn();
  noStroke(); fill(...C.paper, 200); textSize(10); textAlign(LEFT, BOTTOM);
  text(`t ${cur.video.currentTime.toFixed(2)} s   f ${vframe}   ${cur.video.playbackRate.toFixed(2)}×   cam Δ(${sgn(gShift.x, 0)},${sgn(gShift.y, 0)})`, vp.x + 8, vp.y + vp.h - 6);
  drawTag();
  if (OBS.state === 'on' && OBS.amt < 0.95) {
    const a = 1 - OBS.amt; noStroke(); textAlign(CENTER, CENTER); textFont(FONT);
    textStyle(ITALIC); textSize(20); fill(C.paper[0], C.paper[1], C.paper[2], 230 * a); text('Unobserved', vp.x + vp.w / 2, vp.y + vp.h / 2 - 12);
    textStyle(NORMAL); textSize(11); fill(C.paper[0], C.paper[1], C.paper[2], 170 * a); text('no affect recorded', vp.x + vp.w / 2, vp.y + vp.h / 2 + 12);
  }
  if (hold) {
    noStroke(); fill(...C.paper, 230); textSize(11); textAlign(RIGHT, TOP);
    text(`HOLD  f ${hold.f}`, vp.x + vp.w - 10, vp.y + 12);
    fill(...C.ink); rect(vp.x + vp.w - 10, vp.y + 28, -4, -14); rect(vp.x + vp.w - 16, vp.y + 28, -4, -14);
  }
  glowOff();
}

/* ---------- 统一调色 GRADE ----------
   所有样本走同一条管线：自动曝光归一 → 色调曲线 → 统一色板（双色调）→ 少量原色。
   残影、多重曝光、时间位移、切片都读取调色后的画面，保证整体一致。 */
const PALETTES = {
  film:      [[16, 20, 22], [50, 58, 60], [114, 120, 114], [190, 188, 174], [246, 240, 226]],
  archive:   [[10, 12, 11], [36, 42, 38], [92, 102, 95], [168, 172, 160], [236, 232, 220]],
  cyanotype: [[8, 18, 36], [16, 48, 88], [48, 100, 148], [148, 182, 204], [236, 240, 238]],
  silver:    [[6, 6, 6], [56, 56, 56], [124, 124, 124], [194, 194, 194], [246, 246, 246]],
  sepia:     [[14, 10, 8], [58, 41, 30], [128, 98, 72], [198, 174, 138], [240, 230, 210]],
  nocturne:  [[2, 6, 4], [10, 38, 24], [38, 104, 68], [146, 196, 156], [228, 248, 232]],
};
function buildPalette(name) {
  const st = PALETTES[name] || PALETTES.archive, pal = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = (i / 255) * (st.length - 1), k = Math.min(st.length - 2, Math.floor(t)), f = t - k;
    for (let c = 0; c < 3; c++) pal[i * 3 + c] = st[k][c] + (st[k + 1][c] - st[k][c]) * f;
  }
  PAL[name] = pal;
}
const PAL = {};   // 已生成的色板缓存
const toneLUT = new Uint8Array(256), levLUT = new Float32Array(256);
/* 单个样本：恢复部分原色；陈列页：统一单色（见 indexPalette / indexColor） */
function gradeFrame(el) {
  if (CFG.gradeMode === 'palette') { gradeInto(el, gradeCv, gradeCtx, grade, CFG.gradePalette, Math.min(1, CFG.gradeColor + (CFG.colorReturn ? 0.15 * P : 0))); return; }
  // 快速模式：统一曝光（每 0.5 秒测一次极小样本的平均亮度）+ 显卡滤镜
  if (!sampCv) { sampCv = document.createElement('canvas'); sampCv.width = 12; sampCv.height = 20; sampCtx = sampCv.getContext('2d', { willReadFrequently: true }); }
  if (cur && cur.spec && (cur.spec.visitor || cur.spec.visitorRec)) { grade.b = 1; grade.init = true; }   // 游客植物：背景是黑的，不做自动曝光
  else if (!grade.init || millis() - (grade.lastSample || 0) > 500) {
    grade.lastSample = millis();
    sampCtx.drawImage(el, 0, 0, 12, 20);
    const d = sampCtx.getImageData(0, 0, 12, 20).data; let m = 0;
    for (let i = 0; i < d.length; i += 4) m += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    m /= (d.length / 4) * 255;
    const target = Math.max(0.6, Math.min(1.8, CFG.gradeMidtone / Math.max(0.05, m)));
    grade.b = grade.init ? grade.b + (target - grade.b) * 0.3 : target; grade.init = true;
  }
  const ov = obsVis();
  const sat = Math.min(1, CFG.gradeColor + (CFG.colorReturn ? 0.15 * P : 0)) * (0.05 + 0.95 * ov);
  const dimF = 0.72 + 0.28 * ov;
  if (FILTER_OK) {
    gradeCtx.filter = `saturate(${sat.toFixed(3)}) sepia(${CFG.gradeTint}) contrast(${CFG.contrast}) brightness(${(grade.b * CFG.brightness * dimF).toFixed(3)})`;
    gradeCtx.drawImage(el, 0, 0, gradeCv.width, gradeCv.height);
    gradeCtx.filter = 'none';
  } else {
    gradeCtx.drawImage(el, 0, 0, gradeCv.width, gradeCv.height);
    gradeComposite(gradeCtx, 0, 0, gradeCv.width, gradeCv.height, sat, CFG.gradeTint, grade.b * CFG.brightness * dimF);
  }
}
function gradeInto(el, cv, cx, grade, palName, ca) {
  const w = cv.width, h = cv.height;
  cx.drawImage(el, 0, 0, w, h);
  let im;
  try { im = cx.getImageData(0, 0, w, h); } catch (e) { pageBlocked = true; return; }
  const d = im.data, n = d.length;
  if (!PAL[palName]) buildPalette(palName);
  // 亮度直方图 → 2% / 98% 分位，平滑后作为黑白场（不同样本被拉到相同的色调范围）
  let lo = 0, hi = 255;
  if (CFG.autoLevels) {
    const hist = new Uint32Array(256); let cnt = 0;
    for (let i = 0; i < n; i += 4 * 7) { hist[(d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8]++; cnt++; }
    let acc = 0; lo = -1;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (lo < 0 && acc > cnt * 0.02) lo = v; if (acc > cnt * 0.98) { hi = v; break; } }
    if (hi - lo < 24) hi = Math.min(255, lo + 24);
    const r = grade.init ? CFG.levelsSpeed : 1; grade.init = true;
    grade.lo += (lo - grade.lo) * r; grade.hi += (hi - grade.hi) * r;
    lo = grade.lo; hi = grade.hi;
  }
  const k = 3 + 7 * (CFG.contrast - 0.5), s0 = 1 / (1 + Math.exp(k * 0.5)), s1 = 1 / (1 + Math.exp(-k * 0.5));
  const gam = 1 / Math.max(0.2, CFG.brightness);
  for (let v = 0; v < 256; v++) {
    let t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
    levLUT[v] = t * 255;
    t = Math.pow(t, gam);
    t = (1 / (1 + Math.exp(-k * (t - 0.5))) - s0) / (s1 - s0);   // S 曲线
    toneLUT[v] = Math.round(Math.min(1, Math.max(0, t)) * 255);
  }
  const pal = PAL[palName];
  for (let i = 0; i < n; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const l = (r * 77 + g * 150 + b * 29) >> 8, q = toneLUT[l] * 3;
    if (ca > 0) {
      const ll = levLUT[l];
      d[i] = pal[q] + (levLUT[r] - ll) * ca;
      d[i + 1] = pal[q + 1] + (levLUT[g] - ll) * ca;
      d[i + 2] = pal[q + 2] + (levLUT[b] - ll) * ca;
    } else { d[i] = pal[q]; d[i + 1] = pal[q + 1]; d[i + 2] = pal[q + 2]; }
  }
  cx.putImageData(im, 0, 0);
}

/* ---------- 实验影像处理 ---------- */
function fxLevels() {
  if (!CFG.fxEnabled) return { strobe: 0, displace: 0, diff: 0 };
  const ov = obsVis();
  const r0 = fxLevelsRaw(); return { strobe: r0.strobe * ov, displace: r0.displace * ov, diff: r0.diff * ov };
}
function fxLevelsRaw() {
  if (!CFG.fxFollowP) return { strobe: CFG.fxStrobe, displace: CFG.fxDisplace, diff: CFG.fxDifference };
  return {
    strobe: CFG.fxStrobe * (0.4 + 0.6 * smooth(P, 0.1, 0.4)),
    displace: CFG.fxDisplace * (0.2 + 0.8 * smooth(P, 0.3, 0.65)),
    diff: CFG.fxDifference * smooth(P, 0.6, 0.95),
  };
}
function pushRing(el) {
  if (!ring.length) return;
  ringHead = (ringHead + 1) % ring.length; ringCount++;
  ring[ringHead].getContext('2d').drawImage(el, 0, 0, ring[ringHead].width, ring[ringHead].height);
}
function ringFrame(ago) {
  if (!ring.length || ringCount === 0) return echoCv;
  const a = Math.min(ago | 0, Math.min(ringCount, ring.length) - 1);
  return ring[(ringHead - a + ring.length * 4) % ring.length];
}
/* 时间位移：画面切成水平条带，每条来自不同时刻 */
function drawDisplaced(ctx, ox, oy, amt) {
  const B = CFG.displaceBands, sw = echoCv.width, sh = echoCv.height;
  ctx.globalAlpha = Math.min(1, 0.35 + amt);
  for (let i = 0; i < B; i++) {
    const t = i / (B - 1);
    const ago = Math.round(t * CFG.displaceFrames * amt);
    if (ago === 0) continue;
    const sy = Math.floor(t * sh * (B - 1) / B), shh = Math.ceil(sh / B) + 1;
    ctx.drawImage(ringFrame(ago), 0, sy, sw, shh, ox, oy + sy / sh * vp.h, vp.w, shh / sh * vp.h);
  }
  ctx.globalAlpha = 1;
}
/* 胶片颗粒 / 暗角 / 相位转换时的负片闪 */
function drawFilmTexture(ctx, R = vp, vign = true) {
  if (!grainPat) grainPat = ctx.createPattern(grainCv, 'repeat');
  ctx.save();
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = CFG.fxGrain;
  ctx.translate(R.x - Math.random() * 256, R.y - Math.random() * 256);
  ctx.fillStyle = grainPat; ctx.fillRect(0, 0, R.w + 256, R.h + 256);
  ctx.restore();
  if (!vig || vig.w !== R.w || vig.h !== R.h || vig.x !== R.x || vig.y !== R.y) {
    const g = ctx.createRadialGradient(R.x + R.w / 2, R.y + R.h / 2, Math.min(R.w, R.h) * 0.3, R.x + R.w / 2, R.y + R.h / 2, Math.hypot(R.w, R.h) * 0.6);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    vig = { g, w: R.w, h: R.h, x: R.x, y: R.y };
  }
  if (vign) { ctx.globalAlpha = CFG.fxVignette; ctx.fillStyle = vig.g; ctx.fillRect(R.x, R.y, R.w, R.h); }
  const fl = (Math.random() - 0.5) * CFG.fxFlicker * 2;   // 亮度闪烁
  ctx.globalAlpha = Math.abs(fl); ctx.fillStyle = fl > 0 ? '#fff' : '#000'; ctx.fillRect(R.x, R.y, R.w, R.h);
  if (flash > 0) {
    ctx.globalCompositeOperation = 'difference'; ctx.globalAlpha = Math.min(1, flash / 0.15);
    ctx.fillStyle = '#fff'; ctx.fillRect(R.x, R.y, R.w, R.h);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}

function drawGrid() {
  const ctx = drawingContext;
  stroke(...C.paper, 40); strokeWeight(1);
  ctx.setLineDash([2, 6]);
  for (let i = 1; i < 4; i++) { line(vp.x + vp.w * i / 4, vp.y, vp.x + vp.w * i / 4, vp.y + vp.h); line(vp.x, vp.y + vp.h * i / 4, vp.x + vp.w, vp.y + vp.h * i / 4); }
  ctx.setLineDash([]);
  // 刻度尺（源像素）
  stroke(...C.paper, 120); noFill();
  const sx = vp.w / cur.w;
  textSize(8); textAlign(LEFT, TOP);
  for (let x = 0; x <= cur.w; x += 50) {
    const big = x % 100 === 0, X = vp.x + x * sx;
    stroke(...C.paper, 120); line(X, vp.y, X, vp.y + (big ? 7 : 4));
    if (big && x % 200 === 0 && x > 0) { noStroke(); fill(...C.paper, 120); text(x, X + 2, vp.y + 8); }
  }
  for (let y = 0; y <= cur.h; y += 50) {
    const big = y % 100 === 0, Y = vp.y + y * sx;
    stroke(...C.paper, 120); line(vp.x, Y, vp.x + (big ? 7 : 4), Y);
    if (big && y % 200 === 0 && y > 0) { noStroke(); fill(...C.paper, 120); text(y, vp.x + 9, Y - 4); }
  }
  // 比例尺
  const L100 = 100 * sx, bx = vp.x + vp.w - L100 - 12, by = vp.y + vp.h - 14;
  stroke(...C.paper, 180); line(bx, by, bx + L100, by); line(bx, by - 3, bx, by + 3); line(bx + L100, by - 3, bx + L100, by + 3);
  noStroke(); fill(...C.paper, 180); textAlign(CENTER, BOTTOM); text('100 px', bx + L100 / 2, by - 3);
  // 切片位置
  stroke(...C.amber, 70); drawingContext.setLineDash([1, 4]);
  line(vp.x + vp.w * 0.5, vp.y + 20, vp.x + vp.w * 0.5, vp.y + vp.h - 20); drawingContext.setLineDash([]);
  noStroke(); fill(...C.amber, 140); textAlign(LEFT, TOP); text('SLIT', vp.x + vp.w * 0.5 + 3, vp.y + 20);
}

function drawTag() {
  const sp = cur.spec, x = vp.x + 10, y = vp.y + 10;
  const l1 = sp.note || sp.short, l2 = sp.name;
  const ctx = drawingContext; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 6;
  noStroke(); textAlign(LEFT, TOP);
  textStyle(ITALIC); textSize(14); fill(...C.paper); text(l1, x + 2, y + 2);
  textStyle(NORMAL); textSize(10); fill(...C.paper, 190); text(l2, x + 2, y + 21);
  ctx.restore();
}

function trailColor(tr) { return mixc(C.cool, C.ink, Math.pow(projFor(tr), 1.6)); }

function drawTrail(tr, s, alpha, ghost) {
  const h = tr.hist, n = h.length;
  if (n < 2) return;
  const c = ghost ? C.dim : trailColor(tr);
  strokeWeight(CFG.trailWidth);
  if (ghost) drawingContext.setLineDash([2, 3]);
  for (let i = 1; i < n; i++) {
    const a = (i / n) ** 1.5 * 220 * CFG.trailOpacity * alpha;
    stroke(c[0], c[1], c[2], a);
    line(h[i - 1].x * s, h[i - 1].y * s, h[i].x * s, h[i].y * s);
  }
  drawingContext.setLineDash([]);
  strokeWeight(1); noStroke();
  for (let i = 0; i < n; i++) {
    if (h[i].f % CFG.tickEvery !== 0) continue;
    const a = (i / n) * 230 * CFG.trailOpacity * alpha;
    fill(c[0], c[1], c[2], a); circle(h[i].x * s, h[i].y * s, 3);
  }
}

function drawPoints(s) {
  for (const tr of trackers) {
    if (!tr.f && !tr.manual) continue;
    const x = tr.x * s, y = tr.y * s, c = trailColor(tr), hv = tr === hovered;
    noFill(); stroke(c[0], c[1], c[2], hv ? 255 : 190); strokeWeight(1);
    circle(x, y, hv ? 11 : 7);
    noStroke(); fill(c[0], c[1], c[2], 230); circle(x, y, 2);
  }
  noStroke();
}
function labelSet() {
  const ranked = trackers.filter((t) => t.f).sort((a, b) => (b.attn * 10 + b.f.sp) - (a.attn * 10 + a.f.sp));
  const list = ranked.slice(0, CFG.labelCount);
  if (hovered && hovered.f && !list.includes(hovered)) list.unshift(hovered);
  return list;
}
/* 追踪点：只在带标注的点上画一个细小的圆，不画准星；未被标注的点不留任何痕迹 */
function drawReticles(s) {
  const shown = new Set(labelSet());
  for (const tr of trackers) {
    if (!shown.has(tr) && !tr.manual) continue;
    const x = tr.x * s, y = tr.y * s, c = trailColor(tr), hv = tr === hovered;
    noFill(); stroke(c[0], c[1], c[2], hv ? 230 : 150); strokeWeight(0.8);
    circle(x, y, hv ? 12 : 8);
  }
  noStroke();
}
function drawReticlesOld(s) {
  for (const tr of trackers) {
    const x = tr.x * s, y = tr.y * s, c = trailColor(tr), hv = tr === hovered;
    stroke(c[0], c[1], c[2], hv ? 255 : 200); strokeWeight(1); noFill();
    const r = hv ? 9 : 6, q = 3;
    line(x - r, y - r, x - r + q, y - r); line(x - r, y - r, x - r, y - r + q);
    line(x + r, y - r, x + r - q, y - r); line(x + r, y - r, x + r, y - r + q);
    line(x - r, y + r, x - r + q, y + r); line(x - r, y + r, x - r, y + r - q);
    line(x + r, y + r, x + r - q, y + r); line(x + r, y + r, x + r, y + r - q);
    if (tr.manual) { line(x - 3, y, x + 3, y); line(x, y - 3, x, y + 3); }
    else { noStroke(); fill(c[0], c[1], c[2]); circle(x, y, 2); }
  }
  noStroke();
}

/* 标注：放在植物覆盖最少的位置（天空、背景、画面两侧的空白），不再遮挡植物 */
function drawLabels(s, ox, oy) {
  const list = labelSet();
  textSize(10);
  placed = [{ x: vp.x, y: vp.y, w: 230, h: 46 }, ...infoRects];      // 左上角样本标签 + 两侧信息区
  for (const tr of list) drawLabel(tr, ox + tr.x * s, oy + tr.y * s, trailColor(tr), tr === hovered);
}

function labelLines(tr, hv) {
  const pt = projFor(tr), f = tr.f, L = LEX.categories[catOf(tr)], k = tr.k % L.emo.length;
  const lines = [];
  lines.push({ t: L.emo[k].charAt(0) + L.emo[k].slice(1).toLowerCase() + '?', a: obsVis(), c: C.ink, sz: 17, lh: 20, it: true, strike: audit.active });
  lines.push({ t: verbFor(tr), a: (0.6 + 0.4 * smooth(pt, 0.3, 0.6)) * obsVis(), c: C.amber });
  lines.push({ t: L.phys, a: 0.7, c: C.paper });
  lines.push({ t: metricFor(tr), a: 0.7, c: C.paper });
  lines.push({ t: `${tid(tr.id)}  v ${f.sp.toFixed(1)} px/s  conf ${confFor(tr).toFixed(2)}`, a: 0.75, c: mixc(C.cool, C.paper, 0.4), mono: true, sz: 9 });
  if (CFG.revealSource) lines.push({ t: '↳ SOURCE: OBSERVER', a: smooth(pt, 0.93, 1) * (0.6 + 0.4 * Math.sin(clock * 2)), c: C.dim });
  if (hv) lines.push({ t: `GAZE ${tr.attn.toFixed(1)} s`, a: 1, c: C.paper });
  return lines.filter((l) => l.a > 0.02);
}

function drawLabel(tr, x, y, c, hv) {
  const vis = labelLines(tr, hv);
  let w = 0, H = 4;
  for (const l of vis) { l.sz = l.sz || 11; l.lh = l.lh || 14; setLineFont(l); w = Math.max(w, textWidth(l.t)); H += l.lh; }
  setLineFont({});
  const W = w + 8;
  const bx0 = area.x, bx1 = area.x + area.w - W, by0 = area.y, by1 = area.y + area.h - H;
  const clampR = (rx, ry) => [Math.min(bx1, Math.max(bx0, rx)), Math.min(by1, Math.max(by0, ry))];
  const cands = [];
  // 画面两侧的空白（不遮挡任何植物）
  for (let k = -3; k <= 3; k++) {
    const ry = y - H / 2 + k * (H + 8);
    if (vp.x - 18 - W >= area.x) cands.push(clampR(vp.x - 18 - W, ry));
    if (vp.x + vp.w + 18 + W <= area.x + area.w) cands.push(clampR(vp.x + vp.w + 18, ry));
  }
  // 画面内部：8 个方向 × 3 个距离
  for (let a = 0; a < 8; a++) for (const d of [40, 85, 140]) {
    const ang = a * Math.PI / 4;
    cands.push(clampR(x + Math.cos(ang) * d - W / 2, y + Math.sin(ang) * d - H / 2));
  }
  const score = (rx, ry) => {
    let o = 0;
    for (const r of placed) o += Math.max(0, Math.min(rx + W, r.x + r.w) - Math.max(rx, r.x)) * Math.max(0, Math.min(ry + H, r.y + r.h) - Math.max(ry, r.y));
    const inside = Math.max(0, Math.min(rx + W, vp.x + vp.w) - Math.max(rx, vp.x)) * Math.max(0, Math.min(ry + H, vp.y + vp.h) - Math.max(ry, vp.y)) / (W * H);
    const coverPx = inside > 0 ? coverageAt(rx, ry, W, H) : 0;
    const dist = Math.hypot(rx + W / 2 - x, ry + H / 2 - y);
    return coverPx * 1200 + inside * 900 + (o / (W * H)) * 4000 + dist * 0.6;
  };
  let best = null, bs = Infinity;
  for (const [rx, ry] of cands) { const sc = score(rx, ry); if (sc < bs) { bs = sc; best = [rx, ry]; } }
  // 迟滞：避免标注在相近位置之间跳动
  if (tr.lp) {
    const [px, py] = clampR(x + tr.lp[0], y + tr.lp[1]);
    const sc = score(px, py);
    if (sc < bs * 1.35 + 20 && sc < 400) { best = [px, py]; bs = sc; }
  }
  const [bx, by] = best;
  tr.lp = [bx - x, by - y];
  placed.push({ x: bx, y: by, w: W, h: H });

  // 引线
  const ax = x < bx ? bx - 2 : x > bx + W ? bx + W + 2 : x;
  const ay = y < by ? by : y > by + H ? by + H : by + 9;
  // 引线：细而柔和的虚线，从标注向追踪点渐隐，停在点前几个像素，不画端点
  {
    const len = Math.hypot(x - ax, y - ay), gap = 7;
    if (len > gap + 4) {
      const ex = x - (x - ax) / len * gap, ey = y - (y - ay) / len * gap;
      const ctx0 = drawingContext, g = ctx0.createLinearGradient(ax, ay, ex, ey);
      g.addColorStop(0, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},0.7)`);
      g.addColorStop(1, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},0.15)`);
      ctx0.save(); ctx0.setLineDash([2, 4]); ctx0.lineCap = 'round'; ctx0.strokeStyle = g; ctx0.lineWidth = 0.8;   // 细而柔和的虚线
      ctx0.beginPath(); ctx0.moveTo(ax, ay); ctx0.lineTo(ex, ey); ctx0.stroke(); ctx0.restore();
    }
  }

  // 文字：无底框，仅用细微阴影保证可读
  const ctx = drawingContext;
  ctx.save(); ctx.shadowColor = `rgba(${C.ink[0]},${C.ink[1]},${C.ink[2]},0.4)`; ctx.shadowBlur = 4;
  const rightSide = bx + W / 2 < x;
  textAlign(rightSide ? RIGHT : LEFT, TOP);
  const tx = rightSide ? bx + W - 2 : bx + 2;
  let ty = by + 2;
  for (const l of vis) {
    setLineFont(l); fill(l.c[0], l.c[1], l.c[2], 255 * l.a);
    text(l.t, tx, ty);
    if (l.strike) {
      const my = ty + l.sz * 0.6, tw = textWidth(l.t);
      stroke(...C.ink, 230); line(rightSide ? tx - tw - 2 : tx - 2, my, rightSide ? tx + 2 : tx + tw + 2, my); noStroke();
    }
    ty += l.lh;
  }
  ctx.restore();
  setLineFont({}); textSize(10); textAlign(LEFT, TOP);
}
function setLineFont(l) {
  textFont(l.mono ? MONO : FONT); textStyle(l.it ? ITALIC : NORMAL); textSize(l.sz || 11);
}

/* =========================================================================
   提取的植物：去背景后的单株植物，重建为点阵（陈列页左侧）
   素材由 tools/extract_plant.py 预先抠图生成（assets/*.png，带透明通道）
   ========================================================================= */
let EXT = { ready: false, hover: false, idx: -1 };
function loadExtraction() {
  const E = window.EXTRACTION;
  if (!E || !E.file) return;
  const img = new Image();
  img.onload = () => {
    if (!E.depth) { buildExtraction(img, E, null); return; }
    const dimg = new Image();                       // 由视频推算的深度图（视差 → 每片叶子的深度）
    dimg.onload = () => buildExtraction(img, E, dimg);
    dimg.onerror = () => buildExtraction(img, E, null);
    dimg.src = E.depth;
  };
  img.src = E.file;
}
function buildExtraction(img, E, dimg) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  let id;
  try { id = cx.getImageData(0, 0, w, h); } catch (e) { pageBlocked = true; return; }
  const d = id.data, n = w * h;
  const A = new Float32Array(n), Lm = new Float32Array(n);
  for (let i = 0; i < n; i++) { A[i] = d[i * 4 + 3] > 100 ? 1 : 0; Lm[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255; }
  // 「膨胀」成体积：轮廓内部越深处越厚（对透明度做两次盒式模糊，近似距离场）
  const blur = (src, rad) => {
    const tmp = new Float32Array(n), out = new Float32Array(n);
    for (let y = 0; y < h; y++) { let acc = 0; const row = y * w;
      for (let x = -rad; x < w; x++) { if (x + rad < w) acc += src[row + x + rad]; if (x - rad - 1 >= 0) acc -= src[row + x - rad - 1]; if (x >= 0) tmp[row + x] = acc / (2 * rad + 1); } }
    for (let x = 0; x < w; x++) { let acc = 0;
      for (let y = -rad; y < h; y++) { if (y + rad < h) acc += tmp[(y + rad) * w + x]; if (y - rad - 1 >= 0) acc -= tmp[(y - rad - 1) * w + x]; if (y >= 0) out[y * w + x] = acc / (2 * rad + 1); } }
    return out;
  };
  const thick = blur(blur(A, 6), 6);
  let relief = blur(blur(Lm.map((v, i) => (A[i] ? v : 0.35)), 5), 5);   // 后备：平滑的明暗
  let depthScale = 0.34, fromVideo = false;
  if (dimg) {                                        // 视频推算的深度：亮 = 近
    const dc = document.createElement('canvas'); dc.width = w; dc.height = h;
    const dx = dc.getContext('2d', { willReadFrequently: true }); dx.drawImage(dimg, 0, 0, w, h);
    try {
      const dd = dx.getImageData(0, 0, w, h).data;
      relief = new Float32Array(n);
      for (let i = 0; i < n; i++) relief[i] = dd[i * 4] / 255;
      depthScale = E.depthScale || 0.42; fromVideo = true;
    } catch (e) { /* 读取失败则用明暗推算 */ }
  }
  const lum = (x, y) => (A[y * w + x] ? Lm[y * w + x] : -1);
  // 采样：取真实的边缘像素（叶缘、叶脉、茎的轮廓）形成连续的 3D 轮廓线；叶面内部只留稀疏的暗点
  const N = E.points || 20000, pts = { fill: [], edge: [], hi: [] };
  const aspect = w / h;
  const mk = (x, y, l, side) => ({
    X: (x / w - 0.5) * aspect, Y: y / h - 0.5,
    Z: -(relief[y * w + x] - 0.5) * depthScale + side * Math.pow(thick[y * w + x], 0.8) * 0.003,
    yn: y / h, ph: Math.random() * 6.283,
  });
  const edgePix = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x;
    if (!A[i]) continue;
    const sil = !A[i - 1] || !A[i + 1] || !A[i - w] || !A[i + w];
    const g = Math.abs(lum(x + 1, y) - lum(x - 1, y)) + Math.abs(lum(x, y + 1) - lum(x, y - 1));
    if (sil || g > 0.16) edgePix.push(i);
  }
  const keep = Math.min(1, N / edgePix.length);
  for (const i of edgePix) {
    if (Math.random() > keep) continue;
    const x = i % w, y = (i / w) | 0, l = Lm[i];
    const p = mk(x, y, l, Math.random() < 0.5 ? 1 : -1);
    if (l > 0.8 && Math.random() < 0.06) pts.hi.push(p); else pts.edge.push(p);
  }
  for (let k = 0; k < N * 0.08; ) {
    const x = 2 + ((Math.random() * (w - 4)) | 0), y = 2 + ((Math.random() * (h - 4)) | 0);
    if (!A[y * w + x]) continue;
    pts.fill.push(mk(x, y, Lm[y * w + x], Math.random() < 0.5 ? 1 : -1)); k++;
  }
  const count = pts.edge.length + pts.hi.length + pts.fill.length;
  // 测量节点：顶端、最左、最右、重心、根部（位于中心平面 Z=0）
  let top = null, left = null, right = null, base = null, sx = 0, sy = 0, cnt = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    if (!A[y * w + x]) continue;
    if (!top || y < top.y) top = { x, y };
    if (!left || x < left.x) left = { x, y };
    if (!right || x > right.x) right = { x, y };
    if (!base || y > base.y) base = { x, y };
    sx += x; sy += y; cnt++;
  }
  const nn = (q) => { const i = (Math.round(q.y) * w + Math.round(q.x)); return { x: q.x / w, y: q.y / h, X: (q.x / w - 0.5) * aspect, Y: q.y / h - 0.5, Z: A[i] ? -(relief[i] - 0.5) * depthScale : 0 }; };
  const nodes = [
    Object.assign(nn(top), { k: 'APEX / INFLORESCENCE', cat: 'reach' }),
    Object.assign(nn(left), { k: 'LEAF TIP · WEST', cat: 'droop' }),
    Object.assign(nn(right), { k: 'LEAF TIP · EAST', cat: 'tremble' }),
    Object.assign(nn({ x: sx / cnt, y: sy / cnt }), { k: 'CENTROID', cat: 'still' }),
    Object.assign(nn(base), { k: 'BASE / ROOT MASS', cat: 'still' }),
  ];
  EXT = { ready: true, hover: false, w, h, pts, count, nodes, E, rect: null, fromVideo,
    yaw: 0, yawBase: 0, autoT: 0, pitch: -0.08, drag: null, spin: 0.22,
    idx: specimens.findIndex((s) => s.id === E.specimenId) };
  // 由正面图像建模的 3D 植物（WebGL）；不支持 WebGL 时仍使用点云
  if (window.Plant3D && E.model !== false) {
    try { const m = new Plant3D(img, dimg, { depthScale: E.depthScale || 0.42, grid: 120 }); if (m.ok) EXT.model = m; } catch (e) { console.warn('3D model unavailable', e); }
  }
}

/* 3D 投影：绕竖直轴（yaw）与水平轴（pitch）旋转，带透视 */
function proj3(p, cx, cy, scale, amp, t) {
  const sway = Math.sin(t * 0.9 + p.yn * 7 + (p.ph || 0) * 0.15) * amp * (1 - p.yn) * (1 - p.yn);
  const X = p.X + sway, Y = p.Y, Z = p.Z;
  const cyw = Math.cos(EXT.yaw), syw = Math.sin(EXT.yaw), cp = Math.cos(EXT.pitch), spch = Math.sin(EXT.pitch);
  const x1 = X * cyw + Z * syw, z1 = -X * syw + Z * cyw;
  const y2 = Y * cp - z1 * spch, z2 = Y * spch + z1 * cp;
  const f = 2.6, k = f / (f + z2);
  return { x: cx + x1 * scale * k, y: cy + y2 * scale * k, k, z: z2 };
}

function drawExtraction(col) {
  const ctx = drawingContext, t = millis() / 1000, sp = specimens[EXT.idx];
  // 标题
  glowOn(); noStroke(); textAlign(LEFT, TOP);
  fill(...C.dim); textSize(9); text('EXTRACTED SPECIMEN', col.x, col.y);
  fill(...C.paper); textSize(11); text(sp ? (sp.note || sp.short) : '', col.x, col.y + 14);
  fill(...C.dim); textSize(9); text(`${EXT.model ? '3D model from front image' : 'background removed'}  ·  ${EXT.fromVideo ? 'depth from video parallax' : 'estimated depth'}  ·  drag to rotate 360°`, col.x, col.y + 31);
  stroke(...C.faint); strokeWeight(1); line(col.x, col.y + 46, col.x + col.w, col.y + 46);
  // 植物位置：上下各留一条标注带，植物在中间
  const topBand = 62, botBand = 74;
  const availH = col.h - 46 - topBand - botBand - 24, availW = col.w * 0.9;
  const sc = Math.min(availW / EXT.w, availH / EXT.h);
  const r = { w: EXT.w * sc, h: EXT.h * sc };
  r.x = col.x + (col.w - r.w) / 2; r.y = col.y + 46 + topBand + (availH - r.h) / 2;
  EXT.rect = r;
  EXT.hover = mouseX >= col.x && mouseX <= col.x + col.w && mouseY >= col.y && mouseY <= col.y + col.h;
  glowOff();
  const M3 = EXT.model;
  // 自动旋转：3D 模型做 360° 连续旋转；点云则左右摆动。拖动时由鼠标控制
  if (!EXT.drag) {
    if (M3) EXT.yaw += EXT.spin * 1.4 * Math.min(0.05, deltaTime / 1000);
    else { EXT.autoT += EXT.spin * Math.min(0.05, deltaTime / 1000); EXT.yaw = EXT.yawBase + 0.8 * Math.sin(EXT.autoT * 1.4); }
  }
  let mv = null;
  if (M3) {
    mv = { x: col.x, y: r.y - 10, w: col.w, h: r.h + 20 };
    const dk = [0.06, 0.11, 0.2], lt = [C.paper[0] / 255, C.paper[1] / 255, C.paper[2] / 255];
    // 3D 模型是独立的图层（放在主画布下面），不再每帧从显卡读回像素 —— 这是之前最卡的地方
    const cvs = M3.render(mv.w, mv.h, Math.min(2, window.devicePixelRatio || 1), EXT.yaw, EXT.pitch, t, 0.004 + 0.02 * P, dk, lt, (window.EXTRACTION && window.EXTRACTION.modelColor != null) ? window.EXTRACTION.modelColor : 1);
    if (!cvs.isConnected) { cvs.id = 'plant3d'; document.body.insertBefore(cvs, document.body.firstChild); }
    Object.assign(cvs.style, { position: 'fixed', left: mv.x + 'px', top: mv.y + 'px', width: mv.w + 'px', height: mv.h + 'px', display: 'block', zIndex: 0, pointerEvents: 'none' });
    EXT.layerShown = frameCount;
    ctx.clearRect(mv.x, mv.y, mv.w, mv.h);
  }
  const cx3 = r.x + r.w / 2, cy3 = r.y + r.h / 2, scale = r.h * 0.95;
  // 投射越强，摆动越大（影像处理在「放大」植物的运动）
  const amp = (0.004 + 0.02 * P);
  const layers = [
    { list: EXT.pts.fill, col: C.ink, a: 0.22, s: 0.9 },
    { list: EXT.pts.edge, col: mixc(C.ink, C.paper, 0.55), a: 0.55, s: 1.0 },
    { list: EXT.pts.hi, col: C.paper, a: 0.85, s: 1.3 },
  ];
  for (const L of (M3 ? [] : layers)) {
    ctx.fillStyle = `rgba(${L.col[0] | 0},${L.col[1] | 0},${L.col[2] | 0},${L.a})`;
    for (const p of L.list) {
      const q = proj3(p, cx3, cy3, scale, amp, t);
      const z = L.s * (0.6 + 0.9 * (q.k - 0.85));          // 越近越大
      ctx.fillRect(q.x, q.y, z, z);
    }
  }
  // 测量节点 + 细线 + 数据标签：标签放在植物上方与下方的空白带里，用长细线连接
  const slots = [
    { x: col.x, y: col.y + 54, al: LEFT },                            // 上左
    { x: col.x + col.w, y: col.y + 54, al: RIGHT },                   // 上右
    { x: col.x, y: col.y + col.h - 22 - botBand + 6, al: LEFT },      // 下左
    { x: col.x + col.w / 2, y: col.y + col.h - 22 - botBand + 6, al: CENTER }, // 下中
    { x: col.x + col.w, y: col.y + col.h - 22 - botBand + 6, al: RIGHT },      // 下右
  ];
  const assign = [0, 2, 1, 3, 4];   // N1 顶端→上左，N2 西→下左，N3 东→上右，N4 重心→下中，N5 根部→下右
  const tags = EXT.nodes.map((nd, i) => {
    const q = M3 ? (() => { const p = M3.project(nd.x, nd.y, mv.w, mv.h, EXT.yaw, EXT.pitch); return { x: mv.x + p.x, y: mv.y + p.y }; })()
                 : proj3({ X: nd.X, Y: nd.Y, Z: nd.Z, yn: nd.y, ph: 0 }, cx3, cy3, scale, amp, t);
    return { nd, i, nx: q.x, ny: q.y, slot: slots[assign[i]] };
  });
  for (const g of tags) {
    const L = LEX.categories[g.nd.cat], emoA = smooth(P, 0.45, 0.75), sl = g.slot;
    const top = sl.y < r.y;
    const anchorY = top ? sl.y + 44 : sl.y - 6;
    const anchorX = sl.al === LEFT ? sl.x + 40 : sl.al === RIGHT ? sl.x - 40 : sl.x;
    glowOn(C.ink, 6, 0.6);
    stroke(...C.cool, 140); strokeWeight(0.7); noFill();
    line(g.nx, g.ny, anchorX, anchorY);
    stroke(...C.cool, 90); line(anchorX - 3, anchorY, anchorX + 3, anchorY);
    stroke(...C.paper, 230); strokeWeight(1); circle(g.nx, g.ny, 9);
    noStroke(); fill(...C.paper); circle(g.nx, g.ny, 2.5);
    textAlign(sl.al, TOP); textSize(9);
    const ty = top ? sl.y : sl.y + 2;
    fill(...C.paper); text(`N${g.i + 1}  ${g.nd.k}`, sl.x, ty);
    fill(...C.dim); text(`x ${g.nd.x.toFixed(2)}  y ${(1 - g.nd.y).toFixed(2)}`, sl.x, ty + 12);
    fill(C.ink[0], C.ink[1], C.ink[2], 60 + 195 * emoA); textSize(10);
    text(emoA > 0.05 ? `${L.emo[g.i % L.emo.length]} ?` : 'affect —', sl.x, ty + 24);
  }
  // 底部：来源与链接
  glowOn(); noStroke(); textAlign(LEFT, BOTTOM); textSize(9);
  stroke(...C.faint); strokeWeight(1); line(col.x, col.y + col.h - 22, col.x + col.w, col.y + col.h - 22); noStroke();
  fill(...(EXT.hover ? C.paper : C.dim));
  text(`SOURCE  ${sp ? sp.name : ''}   ${EXT.hover ? '·  OPEN ›' : ''}`, col.x, col.y + col.h);
  // 悬停：一条细线连到它在陈列中的原视频
  const cell = indexCells[EXT.idx];
  if (cell && (EXT.hover || hoverCell === EXT.idx)) {
    const bn = tags[tags.length - 1];
    stroke(...C.cool, 170); strokeWeight(0.8); drawingContext.setLineDash([3, 4]);
    line(bn.nx, bn.ny, cell.r.x, cell.r.y + cell.r.h); drawingContext.setLineDash([]);
    noFill(); stroke(...C.cool); rect(cell.r.x - 2, cell.r.y - 2, cell.r.w + 4, cell.r.h + 4);
  }
  glowOff(); noStroke();
}

/* =========================================================================
   观察者（摄像头）
   互动 1：检测屏幕前是否有人在看。有人看，投射系数 P 才增长；没人看，P 回落，情绪消失。
   互动 3：把观察者也当作样本 —— 用追踪植物的同一套算法追踪观察者的动作，
          再用同一套情绪词汇给观察者贴标签。
   只在本机处理画面，不识别身份，不保存、不上传任何图像。
   ========================================================================= */
let OBS = { state: 'off', amt: 1, present: false, lastMotion: -1e9, E: 0, trackers: [], cat: 'still', cand: null, candT: 0, k: 0, f: null, logT: 0, presentSince: 0, lastT: -1 };
const obsProbe = new V.Probe();
let obsMirror, obsMirrorCtx, obsCv, obsCtx;
async function startCamera() {
  if (OBS.state === 'on' || OBS.state === 'asking') return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { OBS.state = 'unavailable'; addLog('Camera unavailable: presence is not measured', 'sys'); return; }
  OBS.state = 'asking';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.className = 'hidden-video';
    v.srcObject = stream; document.body.appendChild(v); await v.play();
    OBS.video = v; OBS.stream = stream;
    const vw = v.videoWidth || 320, vh = v.videoHeight || 240;
    obsProbe.setup(vw, vh, 80);
    obsMirror = document.createElement('canvas'); obsMirror.width = 240; obsMirror.height = Math.round(240 * vh / vw); obsMirrorCtx = obsMirror.getContext('2d');
    obsCv = document.createElement('canvas'); obsCv.width = obsMirror.width; obsCv.height = obsMirror.height; obsCtx = obsCv.getContext('2d', { willReadFrequently: true });
    OBS.gs = { lo: 0, hi: 255, init: false };
    OBS.state = 'on'; OBS.lastMotion = millis(); OBS.present = true; OBS.presentSince = millis();
    addLog('Observer camera on. The observer is now also a specimen.', 'sys');
  } catch (e) {
    OBS.state = 'denied';
    addLog('Camera not permitted: presence is not measured', 'sys');
  }
}
function stopCamera() {
  if (OBS.stream) for (const t of OBS.stream.getTracks()) t.stop();
  if (OBS.video) OBS.video.remove();
  OBS = Object.assign(OBS, { state: 'off', present: false, video: null, stream: null, trackers: [] });
  addLog('Observer camera off', 'sys');
}
function updateObserver(dt) {
  if (OBS.state !== 'on' || !OBS.video || OBS.video.readyState < 2) return;
  const now = millis();
  if (now - OBS.lastT < 1000 / 15) return;               // 15 帧/秒足够
  const vdt = OBS.lastT < 0 ? 1 / 15 : (now - OBS.lastT) / 1000;
  OBS.lastT = now;
  // 镜像（像照镜子一样）
  obsMirrorCtx.save(); obsMirrorCtx.translate(obsMirror.width, 0); obsMirrorCtx.scale(-1, 1);
  obsMirrorCtx.drawImage(OBS.video, 0, 0, obsMirror.width, obsMirror.height); obsMirrorCtx.restore();
  obsProbe.grab(obsMirror);
  OBS.E = V.updateHeat(obsProbe, { x: 0, y: 0 }, CFG.presenceNoise, 0.8);
  // 自动校准：持续估计摄像头的「空镜」噪声底，动作明显高于它才算有人
  if (OBS.floor == null) OBS.floor = OBS.E;
  OBS.floor = OBS.E < OBS.floor ? OBS.floor + (OBS.E - OBS.floor) * 0.3 : OBS.floor + (OBS.E - OBS.floor) * 0.002;
  OBS.thr = Math.max(CFG.presenceThreshold, OBS.floor * 2.5 + 0.05);
  if (OBS.E > OBS.thr) OBS.lastMotion = now;
  const was = OBS.present;
  OBS.present = now - OBS.lastMotion < CFG.presenceHold * 1000;
  if (started && was !== OBS.present) {
    if (OBS.present) { OBS.presentSince = now; addLog('Observer detected. Observation resumes.', 'sys'); }
    else addLog(LEX.absentNote || 'No observer present. Affect: none.', 'meta');
  }
  // 追踪观察者：与植物相同的算法
  const ref = 1080 / Math.min(obsProbe.w, obsProbe.h), g0 = { x: 0, y: 0 };
  OBS.vclock = (OBS.vclock || 0) + vdt;
  for (const tr of OBS.trackers.slice()) {
    const r = V.trackPoint(obsProbe, tr.x, tr.y, g0, 4, 3);
    if (!r || r.err > 30 || r.tex < 4) { OBS.trackers.splice(OBS.trackers.indexOf(tr), 1); continue; }
    tr.x += r.lx; tr.y += r.ly;
    const lx = r.lx * ref, ly = r.ly * ref;
    tr.lx = (tr.lx || 0) + lx; tr.ly = (tr.ly || 0) + ly;
    tr.samples.push({ vx: lx / vdt, vy: ly / vdt, lx: tr.lx, ly: tr.ly, t: OBS.vclock });
    while (tr.samples.length > 2 && OBS.vclock - tr.samples[0].t > CFG.windowSec) tr.samples.shift();
    tr.f = V.computeFeatures(tr.samples);
  }
  if (OBS.trackers.length < 8) for (const p of V.seedPoints(obsProbe, OBS.trackers, 8 - OBS.trackers.length, { margin: 9, minEigen: 500, bias: 0.85, minDist: 8 })) OBS.trackers.push({ x: p.x, y: p.y, samples: [], f: null });
  // 观察者整体的运动特征：取运动最明显的追踪点
  let best = null;
  for (const tr of OBS.trackers) if (tr.f && (!best || tr.f.sp > best.f.sp)) best = tr;
  if (best) {
    OBS.f = best.f;
    const sc = V.scoreCategories(best.f, 0, CFG.sensitivity);
    let c = OBS.cat, bs = -1; for (const k in sc) if (k !== 'respond' && sc[k] > bs) { bs = sc[k]; c = k; }
    if (c !== OBS.cat) { if (c !== OBS.cand) { OBS.cand = c; OBS.candT = 0; } OBS.candT += vdt; if (OBS.candT > 1.2) { OBS.cat = c; OBS.cand = null; OBS.k = Math.floor(Math.random() * 3); } }
  }
  // 偶尔把观察者写进日志，与植物使用同样的句子
  OBS.logT -= vdt;
  if (started && mode === 'single' && OBS.present && OBS.logT <= 0 && OBS.f) {
    OBS.logT = CFG.observerLogEvery * (0.7 + Math.random() * 0.6);
    const L = LEX.categories[OBS.cat];
    if (P < 0.5) addLog(`OBSERVER  ${L.phys} · v ${OBS.f.sp.toFixed(1)} px/s`, 'desc');
    else addLog(`OBSERVER  ${fill2(L.verb[OBS.k % L.verb.length])}.  ${L.emo[OBS.k % L.emo.length].toLowerCase()}?`, 'proj');
  }
}
/* 观看程度 0–1：有人看为 1，没人看渐变到 0（摄像头关闭时恒为 1） */
function obsVis() { return OBS.state === 'on' ? OBS.amt : 1; }
const fill2 = (v) => v.replace(/\{nb\}/g, 'the specimen');
function drawObserverPanel(r) {
  const ctx = drawingContext;
  noStroke(); textAlign(LEFT, TOP); textFont(FONT); textStyle(NORMAL);
  fill(...C.dim); textSize(10); text('SPECIMEN · OBSERVER', r.x, r.y);
  const ih = r.w * 0.75, iy = r.y + 16;
  if (OBS.state !== 'on') {
    stroke(...C.faint); noFill(); rect(r.x, iy, r.w, ih); noStroke();
    fill(...C.dim); textSize(11); textAlign(CENTER, CENTER);
    text(OBS.state === 'asking' ? 'waiting for camera permission…' : 'camera not available\npresence is not measured', r.x + r.w / 2, iy + ih / 2);
    return;
  }
  ctx.save(); ctx.globalAlpha = OBS.present ? 1 : 0.35;
  ctx.drawImage(obsMirror, r.x, iy, r.w, ih); ctx.restore();   // 观众画面保留原本的颜色
  stroke(...C.faint); noFill(); rect(r.x - 0.5, iy - 0.5, r.w + 1, ih + 1);
  // 观察者身上的追踪点：只显示当前位置
  const sx = r.w / obsProbe.w, sy = ih / obsProbe.h;
  for (const tr of OBS.trackers) { if (!tr.f) continue; noFill(); stroke(...C.ink, 200); strokeWeight(1); circle(r.x + tr.x * sx, iy + tr.y * sy, 7); }
  noStroke();
  // 动作量（与出现判定的阈值）
  const thr = OBS.thr || CFG.presenceThreshold, mx = Math.max(thr * 3, 0.0001), bw = r.w;
  fill(...C.faint); rect(r.x, iy + ih + 4, bw, 2);
  fill(...(OBS.present ? C.cool : C.dim)); rect(r.x, iy + ih + 4, bw * Math.min(1, OBS.E / mx), 2);
  fill(...C.paper, 160); rect(r.x + bw * (thr / mx), iy + ih + 2, 1, 6);
  let y = iy + ih + 12;
  if (!OBS.present) {
    textStyle(ITALIC); textSize(16); fill(...C.dim); text('No observer.', r.x, y);
    textStyle(NORMAL); textSize(10); text('Affect: none.', r.x, y + 20);
    return;
  }
  if (OBS.f) {
    const L = LEX.categories[OBS.cat], e = L.emo[OBS.k % L.emo.length];
    textStyle(ITALIC); textSize(16); fill(...C.ink); text(e.charAt(0) + e.slice(1).toLowerCase() + '?', r.x, y);
    textStyle(NORMAL); textSize(10); fill(...C.amber); text(fill2(L.verb[OBS.k % L.verb.length]), r.x, y + 20);
    textFont(MONO); textSize(9); fill(...C.dim);
    text(`v ${OBS.f.sp.toFixed(1)} px/s   watching ${((millis() - OBS.presentSince) / 1000).toFixed(0)} s`, r.x, y + 34);
    textFont(FONT);
  }
}

/* =========================================================================
   Let your plant be observed —— 识别镜头里的植物，去掉人，只分析植物，并录下一段植物
   1 植物识别：植被指数（绿色程度）+ 与绿叶相连的高饱和区域（花），在低分辨率上逐帧计算遮罩
   2 去掉人：肤色区域（脸、手）及其周围被排除；衣服等非植物区域本来就不在遮罩里
   3 只分析植物：把遮罩外的一切涂黑，再交给与其他样本相同的追踪、标注流程
   4 录像：植物（已去掉人）录下约 20 秒，加入陈列页成为新样本；只保存在浏览器内存里，
     不写入这台电脑，刷新页面后消失
   ========================================================================= */
let VIS = { stage: 'off', box: null, found: 0, lost: 0, idle: 0, cv: null, ctx: null, video: null, startedAt: 0, det: null, detCtx: null, count: 0 };
function enterVisitor() {
  if (!started) return;
  if (OBS.state !== 'on') startCamera();
  if (VIS.stage === 'live') endVisitor(true);
  mode = 'visitor'; modeClock = 0; transit = null; hovered = null;
  VIS.stage = 'setup'; VIS.found = 0; VIS.idle = 0; VIS.box = null;
  addLog('Visitor specimen requested. Waiting for a plant.', 'sys');
}
function endVisitor(silent) {
  if (VIS.rec && VIS.rec.state === 'recording') { VIS.discard = !VIS.recordedEnough(); try { VIS.rec.stop(); } catch (e) { /* */ } }
  if (VIS.stage === 'live' && cur && cur.spec.visitor) {
    if (!VIS.savedSpec) {
      const secs = ((millis() - VIS.startedAt) / 1000).toFixed(0);
      addLog(`Visitor plant withdrawn after ${secs} s · too short to keep`, 'meta');
    }
    if (VIS.video) { try { VIS.video.srcObject.getTracks().forEach((t) => t.stop()); } catch (e) { /* */ } VIS.video.remove(); }
    VIS.video = null; trackers = []; ghosts = [];
    cur = null;
    if (mode === 'single') { mode = 'index'; modeClock = -5; }   // 等待新样本载入时先回到陈列页（暂停自动播放几秒）
  }
  VIS.stage = silent ? 'off' : 'setup'; VIS.found = 0; VIS.box = null; VIS.idle = 0;
  if (!silent) { mode = 'visitor'; modeClock = 0; }
}

/* ---------- 植物 / 人 的遮罩（低分辨率，原始方向，不镜像） ---------- */
function computePlantMask() {
  const v = OBS.video, VW = v.videoWidth, VH = v.videoHeight;
  if (!VIS.det) {
    VIS.det = document.createElement('canvas'); VIS.det.width = CFG.plantMaskWidth; VIS.det.height = Math.round(CFG.plantMaskWidth * VH / VW);
    VIS.detCtx = VIS.det.getContext('2d', { willReadFrequently: true });
    VIS.maskCv = document.createElement('canvas'); VIS.maskCv.width = VIS.det.width; VIS.maskCv.height = VIS.det.height;
    VIS.maskCtx = VIS.maskCv.getContext('2d');
    VIS.vizCv = document.createElement('canvas'); VIS.vizCv.width = VIS.det.width; VIS.vizCv.height = VIS.det.height;
    VIS.vizCtx = VIS.vizCv.getContext('2d');
  }
  const W = VIS.det.width, H = VIS.det.height, n = W * H;
  VIS.detCtx.drawImage(v, 0, 0, W, H);
  const d = VIS.detCtx.getImageData(0, 0, W, H).data;
  // 盒式平均（用于局部密度 / 平滑）
  const boxAvg = (src, R) => {
    const out = new Float32Array(n);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let a = 0, c = 0;
      for (let yy = Math.max(0, y - R); yy <= Math.min(H - 1, y + R); yy++) for (let xx = Math.max(0, x - R); xx <= Math.min(W - 1, x + R); xx++) { a += src[yy * W + xx]; c++; }
      out[y * W + x] = a / c;
    }
    return out;
  };
  const dil = (src, rad) => {
    const tmp = new Uint8Array(n), out = new Uint8Array(n);
    for (let y = 0; y < H; y++) { let run = -1e9; for (let x = 0; x < W; x++) { if (src[y * W + x]) run = x; tmp[y * W + x] = x - run <= rad ? 1 : 0; }
      run = 1e9; for (let x = W - 1; x >= 0; x--) { if (src[y * W + x]) run = x; if (run - x <= rad) tmp[y * W + x] = 1; } }
    for (let x = 0; x < W; x++) { let run = -1e9; for (let y = 0; y < H; y++) { if (tmp[y * W + x]) run = y; out[y * W + x] = y - run <= rad ? 1 : 0; }
      run = 1e9; for (let y = H - 1; y >= 0; y--) { if (tmp[y * W + x]) run = y; if (run - y <= rad) out[y * W + x] = 1; } }
    return out;
  };
  // 只保留面积足够大的连通区域
  const bigOnly = (src, minFrac) => {
    const lab = new Int32Array(n).fill(-1), out = new Uint8Array(n), st = [];
    for (let i = 0; i < n; i++) {
      if (!src[i] || lab[i] !== -1) continue;
      const comp = []; st.push(i); lab[i] = i;
      while (st.length) { const k = st.pop(); comp.push(k); const x = k % W;
        if (x > 0 && src[k - 1] && lab[k - 1] === -1) { lab[k - 1] = i; st.push(k - 1); }
        if (x < W - 1 && src[k + 1] && lab[k + 1] === -1) { lab[k + 1] = i; st.push(k + 1); }
        if (k >= W && src[k - W] && lab[k - W] === -1) { lab[k - W] = i; st.push(k - W); }
        if (k < n - W && src[k + W] && lab[k + W] === -1) { lab[k + W] = i; st.push(k + W); } }
      if (comp.length >= n * minFrac) for (const k of comp) out[k] = 1;
    }
    return out;
  };
  // 主体植物：最大的一块，加上至少有它 30% 大的其他块（例如分开的花枝）
  const mainPlant = (src) => {
    const lab = new Int32Array(n).fill(-1), comps = [], st = [];
    for (let i = 0; i < n; i++) {
      if (!src[i] || lab[i] !== -1) continue;
      const comp = []; st.push(i); lab[i] = i;
      while (st.length) { const k = st.pop(); comp.push(k); const x = k % W;
        if (x > 0 && src[k - 1] && lab[k - 1] === -1) { lab[k - 1] = i; st.push(k - 1); }
        if (x < W - 1 && src[k + 1] && lab[k + 1] === -1) { lab[k + 1] = i; st.push(k + 1); }
        if (k >= W && src[k - W] && lab[k - W] === -1) { lab[k - W] = i; st.push(k - W); }
        if (k < n - W && src[k + W] && lab[k + W] === -1) { lab[k + W] = i; st.push(k + W); } }
      comps.push(comp);
    }
    const out = new Uint8Array(n);
    if (!comps.length) return out;
    const big = Math.max(...comps.map((c) => c.length));
    for (const c of comps) if (c.length >= Math.max(big * 0.3, n * 0.008)) for (const k of c) out[k] = 1;
    return out;
  };
  const Y = new Float32Array(n), veg = new Uint8Array(n), skinC = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], s = r + g + b + 1;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
    const y = 0.299 * r + 0.587 * g + 0.114 * b, cr = 128 + 0.5 * r - 0.4187 * g - 0.0813 * b, cb = 128 - 0.1687 * r - 0.3313 * g + 0.5 * b;
    Y[i] = y;
    let hue = 0; if (mx > mn) { hue = mx === r ? 60 * (((g - b) / (mx - mn)) % 6) : mx === g ? 60 * ((b - r) / (mx - mn) + 2) : 60 * ((r - g) / (mx - mn) + 4); if (hue < 0) hue += 360; }
    // 绿色植物；色相在黄绿—青绿之间的也算（偏黄、橄榄色、发白的叶子）
    veg[i] = g > 28 && y > 30 && ((2 * g - r - b) / s > CFG.plantGreenness && sat > 0.1 || (hue > 48 && hue < 170 && sat > 0.14)) ? 1 : 0;
    skinC[i] = y > 45 && cr > 138 && cr < 176 && cb > 80 && cb < 127 && r > g && r > b && sat > 0.12 ? 1 : 0; // 肤色候选
  }
  // 纹理：植物细节多，皮肤（脸、手）平滑
  const grad = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; grad[i] = Math.abs(Y[Math.min(i + 1, y * W + W - 1)] - Y[i]) + Math.abs(Y[Math.min(i + W, n - 1)] - Y[i]); }
  const tex = boxAvg(grad, 1);
  // 人：肤色 + 平滑 + 成片（足够密、足够大）
  const skinS = new Uint8Array(n); for (let i = 0; i < n; i++) skinS[i] = skinC[i] && tex[i] < 9 ? 1 : 0;
  const dens = boxAvg(skinS, 2), skin0 = new Uint8Array(n);
  for (let i = 0; i < n; i++) skin0[i] = skinS[i] && dens[i] > 0.55 ? 1 : 0;
  const skin = bigOnly(skin0, 0.004), skinD = dil(skin, 3);
  // 植物：绿色部分，加上紧挨着绿色、细节丰富的部分（花、枯叶、茎），再去掉人
  // 只认成片的绿色（零散的绿色噪点不算）
  const vegA = boxAvg(veg, 1), vegS = new Uint8Array(n); for (let i = 0; i < n; i++) vegS[i] = veg[i] && vegA[i] > 0.45 ? 1 : 0;
  const vegD = dil(vegS, 3), plant0 = new Uint8Array(n);   // 只在绿叶旁边很近的地方接纳花、茎
  for (let i = 0; i < n; i++) plant0[i] = (vegS[i] || (tex[i] > 11 && vegD[i])) && !skinD[i] ? 1 : 0;
  const plant = mainPlant(plant0);
  VIS.main = dil(plant, 2); VIS.mainW = W; VIS.mainH = H;   // 追踪点只放在主体植物上
  // 录像用的严格遮罩：只要叶子本身（不带旁边的花纹、袖子、手），离人更远一圈
  {
    const skinFar = dil(skin, 7), rm = VIS.recMaskCtx || (VIS.recMaskCv = document.createElement('canvas'), VIS.recMaskCv.width = W, VIS.recMaskCv.height = H, VIS.recMaskCtx = VIS.recMaskCv.getContext('2d'));
    const ri = VIS.recMaskCtx.createImageData(W, H), strict = new Uint8Array(n);
    for (let i = 0; i < n; i++) strict[i] = plant[i] && vegS[i] && !skinFar[i] ? 1 : 0;
    const sa = boxAvg(strict, 1);
    for (let i = 0; i < n; i++) { const a = skinFar[i] || !plant[i] ? 0 : Math.min(1, sa[i] * 1.6); ri.data[i * 4] = ri.data[i * 4 + 1] = ri.data[i * 4 + 2] = 255; ri.data[i * 4 + 3] = 255 * (a > 0.35 ? a : 0); }
    VIS.recMaskCtx.putImageData(ri, 0, 0); void rm;
  }
  let pc = 0, sc = 0;
  for (let i = 0; i < n; i++) { pc += plant[i]; sc += skin[i]; }
  // 平滑：填补叶片之间的小缝
  const sm0 = boxAvg(plant, 1), sm = new Float32Array(n);
  for (let i = 0; i < n; i++) sm[i] = skinD[i] || !plant[i] ? 0 : sm0[i];   // 平滑只在植物内部，不向外扩出背景
  // 遮罩图（白 = 植物）与可视化（蓝 = 植物，灰 = 被排除的人）
  const mi = VIS.maskCtx.createImageData(W, H), vi = VIS.vizCtx.createImageData(W, H);
  let minx = W, miny = H, maxx = -1, maxy = -1, area = 0;
  for (let i = 0; i < n; i++) {
    const m = sm[i] > 0.42 ? Math.min(1, (sm[i] - 0.42) / 0.25) : 0;   // 边缘收紧，不带出背景
    mi.data[i * 4] = mi.data[i * 4 + 1] = mi.data[i * 4 + 2] = 255; mi.data[i * 4 + 3] = 255 * m;
    if (m > 0.5) { area++; const x = i % W, y = (i / W) | 0; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
    if (m > 0.1) { vi.data[i * 4] = C.ink[0]; vi.data[i * 4 + 1] = C.ink[1]; vi.data[i * 4 + 2] = C.ink[2]; vi.data[i * 4 + 3] = 90 * m; }
    else if (skinD[i]) { vi.data[i * 4] = vi.data[i * 4 + 1] = vi.data[i * 4 + 2] = 20; vi.data[i * 4 + 3] = 170; }
  }
  VIS.maskCtx.putImageData(mi, 0, 0); VIS.vizCtx.putImageData(vi, 0, 0);
  VIS.plantFrac = area / n; VIS.skinFrac = sc / n;
  if (area > 0) {
    const pad = 0.06, bx = Math.max(0, minx / W - pad), by = Math.max(0, miny / H - pad);
    const nb = { x: bx, y: by, w: Math.min(1, (maxx + 1) / W + pad) - bx, h: Math.min(1, (maxy + 1) / H + pad) - by };
    if (!VIS.box) VIS.box = nb; else for (const k of ['x', 'y', 'w', 'h']) VIS.box[k] += (nb[k] - VIS.box[k]) * 0.25;
  }
  VIS.ok = VIS.plantFrac > CFG.plantMinArea;
}

function updateVisitor(dt) {
  if (OBS.state !== 'on' || !OBS.video || OBS.video.readyState < 2) return;
  if (frameCount % 2 === 0) computePlantMask();
  if (VIS.ok) { VIS.found += dt; VIS.lost = 0; } else { VIS.found = Math.max(0, VIS.found - dt * 2); VIS.lost += dt; }
  if (VIS.stage === 'setup') {
    VIS.idle = VIS.ok ? 0 : VIS.idle + dt;
    if (VIS.needClear) {                              // 等上一株植物离开画面，避免把同一株重复录下
      VIS.clearT = VIS.ok ? 0 : VIS.clearT + dt;
      if (VIS.clearT > 1) VIS.needClear = false;
      VIS.found = 0;
    }
    if (!VIS.needClear && VIS.found > CFG.plantLockSeconds && VIS.box) startVisitorSpecimen();
    else if (VIS.idle > CFG.visitorTimeout) { addLog('No plant found. Returning to the index.', 'sys'); VIS.stage = 'off'; goIndex(); }
  } else if (VIS.stage === 'live') {
    drawVisitorFrame();
    if (frameCount % 30 === 0) for (const tr of trackers) if (tr.f) VIS.tally[catOf(tr)] = (VIS.tally[catOf(tr)] || 0) + 1;
    const recT = (millis() - VIS.startedAt) / 1000;
    if (VIS.rec && VIS.rec.state === 'recording' && recT > CFG.visitorRecordSeconds) VIS.rec.stop();
    if (VIS.lost > CFG.visitorLostSeconds && !VIS.savedSpec) {
      if (VIS.rec && VIS.rec.state === 'recording' && VIS.recordedEnough()) VIS.rec.stop();   // 植物拿开了：够长就保存
      else endVisitor(false);
    }
  }
}
/* 只画植物：裁出植物所在区域，遮罩外涂黑（人、背景都被去掉） */
function plantAt(u, v, mirrored) {
  if (!VIS.main) return true;
  const x = Math.floor((mirrored ? 1 - u : u) * VIS.mainW), y = Math.floor(v * VIS.mainH);
  if (x < 0 || y < 0 || x >= VIS.mainW || y >= VIS.mainH) return false;
  return VIS.main[y * VIS.mainW + x] === 1;
}
/* 观察画面：完整的摄像头画面（镜像），主体植物以外的部分压暗 —— 镜头一直在 */
function drawVisitorDisplay() {
  const v = OBS.video, c = VIS.dctx, W = VIS.dcv.width, H = VIS.dcv.height;
  c.save(); c.translate(W, 0); c.scale(-1, 1); c.drawImage(v, 0, 0, W, H); c.restore();
  const o = VIS.octx; o.globalCompositeOperation = 'copy'; o.fillStyle = `rgba(0,0,0,${CFG.visitorDim})`; o.fillRect(0, 0, W, H);
  o.globalCompositeOperation = 'destination-out'; o.save(); o.translate(W, 0); o.scale(-1, 1); o.imageSmoothingEnabled = true; o.drawImage(VIS.maskCv, 0, 0, W, H); o.restore();
  o.globalCompositeOperation = 'source-over';
  c.drawImage(VIS.ocv, 0, 0);
}
function drawVisitorFrame() {
  const v = OBS.video, VW = v.videoWidth, VH = v.videoHeight, b = VIS.box, c = VIS.ctx, W = VIS.cv.width, H = VIS.cv.height;
  // 保持样本画布的比例：以植物框中心裁切
  const asp = W / H; let cw = b.w * VW, ch = b.h * VH;
  if (cw / ch > asp) ch = cw / asp; else cw = ch * asp;
  const cx = (b.x + b.w / 2) * VW, cy = (b.y + b.h / 2) * VH;
  const sx = Math.max(0, Math.min(VW - cw, cx - cw / 2)), sy = Math.max(0, Math.min(VH - ch, cy - ch / 2));
  VIS.tmpCtx.globalCompositeOperation = 'copy';
  VIS.tmpCtx.drawImage(v, sx, sy, cw, ch, 0, 0, W, H);
  VIS.tmpCtx.globalCompositeOperation = 'destination-in'; VIS.tmpCtx.imageSmoothingEnabled = true;
  const RM = VIS.recMaskCv || VIS.maskCv, mW = RM.width, mH = RM.height;   // 录像：严格遮罩，不能出现人
  VIS.tmpCtx.drawImage(RM, sx / VW * mW, sy / VH * mH, cw / VW * mW, ch / VH * mH, 0, 0, W, H);
  VIS.tmpCtx.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.drawImage(VIS.tmpCv, 0, 0);
}
function startVisitorSpecimen() {
  const b = VIS.box, VW = OBS.video.videoWidth, VH = OBS.video.videoHeight, portrait = b.h * VH >= b.w * VW;
  VIS.cv = document.createElement('canvas'); VIS.cv.width = portrait ? 360 : 640; VIS.cv.height = portrait ? 640 : 360;
  VIS.ctx = VIS.cv.getContext('2d');
  VIS.tmpCv = document.createElement('canvas'); VIS.tmpCv.width = VIS.cv.width; VIS.tmpCv.height = VIS.cv.height; VIS.tmpCtx = VIS.tmpCv.getContext('2d');
  drawVisitorFrame();
  VIS.dcv = document.createElement('canvas'); VIS.dcv.width = 960; VIS.dcv.height = Math.round(960 * VH / VW); VIS.dctx = VIS.dcv.getContext('2d');
  VIS.ocv = document.createElement('canvas'); VIS.ocv.width = VIS.dcv.width; VIS.ocv.height = VIS.dcv.height; VIS.octx = VIS.ocv.getContext('2d');
  const recStream = VIS.cv.captureStream(30);          // 录像：只有植物（人已去掉）
  const stream = recStream;                            // 主画面也只有植物（人和背景都去掉）；完整镜头只在左下角的小画面里
  const el = document.createElement('video'); el.muted = true; el.playsInline = true; el.className = 'hidden-video';
  el.srcObject = stream; document.body.appendChild(el); el.play().catch(() => {});
  VIS.video = el; VIS.savedSpec = null; VIS.discard = false;
  // 录下植物（已去掉人）：只保存在内存
  VIS.chunks = []; VIS.rec = null;
  const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
  const mime = window.MediaRecorder ? types.find((t) => MediaRecorder.isTypeSupported(t)) : null;
  if (mime) {
    try {
      const rec = new MediaRecorder(recStream, { mimeType: mime, videoBitsPerSecond: 2500000 });
      rec.ondataavailable = (e) => { if (e.data && e.data.size) VIS.chunks.push(e.data); };
      rec.onstop = () => finishVisitorRecording(mime);
      rec.start(500); VIS.rec = rec;
    } catch (e) { VIS.rec = null; }
  }
  VIS.recordedEnough = () => (millis() - VIS.startedAt) / 1000 >= CFG.visitorMinRecord;
  const spec = { id: 'VISITOR', name: 'visitor plant', note: 'visitor plant · live', short: 'visitor plant', visitor: true, el, gs: { lo: 0, hi: 255, init: false } };
  spec.thumbCv = document.createElement('canvas'); spec.thumbCv.width = spec.thumbCv.height = 4; spec.thumbCtx = spec.thumbCv.getContext('2d');
  const c = { idx: -1, spec, video: el, w: 0, h: 0, ready: false, error: null };
  cur = c; mode = 'single'; modeClock = 0; specClock = 0; hovered = null; transit = null;
  VIS.stage = 'live'; VIS.startedAt = millis(); VIS.lost = 0; VIS.tally = {};
  if (CFG.fxEnabled) flash = 0.2;
  addLog('Plant detected. People removed from the image. Recording specimen.', 'sys');
  const go = () => { if (cur === c) onVideoReady(c); };
  if (el.readyState >= 2) go(); else el.addEventListener('loadeddata', go, { once: true });
}
/* 录像结束：成为陈列页上的新样本（只在内存中） */
function finishVisitorRecording(mime) {
  if (VIS.discard || !VIS.chunks.length) { VIS.chunks = []; if (VIS.stage === 'live') endVisitor(false); return; }
  const blob = new Blob(VIS.chunks, { type: mime.split(';')[0] }); VIS.chunks = [];
  VIS.count++;
  const d = new Date(), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const counts = VIS.tally || {}, top = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  const sp = { file: URL.createObjectURL(blob), id: `PL-V${String(VIS.count).padStart(2, '0')}`, name: `visitor plant ${VIS.count}`, note: `visitor plant ${VIS.count} · ${hm}`, visitorRec: true };
  specimens.push(sp); sp.loadState = 'done'; prepareSpecimen(sp, specimens.length - 1);
  VIS.savedSpec = sp;
  addLog(`Visitor plant ${VIS.count} added to the index${top ? ` · most frequent label: ${LEX.categories[top].emo[0].toLowerCase()}?` : ''}`, 'meta');
  say(`Visitor plant ${VIS.count} added to the index`);
  // 连续使用：存好后立刻回到等待画面，等下一株植物（上一株拿开之后才会开始新的录像）
  endVisitor(false);
  VIS.needClear = true; VIS.clearT = 0; VIS.lastAdded = VIS.count;
}

function drawVisitorSetup() {
  const ctx = drawingContext;
  noStroke(); textFont(FONT); textAlign(CENTER, TOP);
  fill(...C.paper); textStyle(ITALIC); textSize(26); text('Let your plant be observed', area.x + area.w / 2, area.y);
  textStyle(NORMAL); textSize(13); fill(...C.dim);
  text('Hold a plant up to the camera: a real one, or a video of one on your phone.', area.x + area.w / 2, area.y + 38);
  textSize(11); text('Only the plant is analysed. People are removed from the image. Nothing is saved to this computer.', area.x + area.w / 2, area.y + 58);
  const top = area.y + 90, avH = area.h - 140;
  if (OBS.state !== 'on' || !OBS.video || OBS.video.readyState < 2) {
    textSize(13); fill(...C.cool); text(OBS.state === 'asking' ? 'Waiting for camera permission…' : 'The camera is not available.', area.x + area.w / 2, top + avH / 2);
    return;
  }
  const VW = OBS.video.videoWidth, VH = OBS.video.videoHeight;
  const w = Math.min(area.w * 0.6, avH * VW / VH), h = w * VH / VW, x = area.x + (area.w - w) / 2, y = top;
  // 镜像显示：摄像头画面 + 识别结果（蓝 = 植物，深灰 = 被排除的人）
  // 主画面不显示人：只显示识别出的植物（其余全黑）；完整镜头只在左下角的小画面里
  if (!VIS.pvCv) { VIS.pvCv = document.createElement('canvas'); VIS.pvCtx = VIS.pvCv.getContext('2d'); }
  const pw = Math.round(w), ph = Math.round(h);
  if (VIS.pvCv.width !== pw || VIS.pvCv.height !== ph) { VIS.pvCv.width = pw; VIS.pvCv.height = ph; }
  const pc = VIS.pvCtx; pc.globalCompositeOperation = 'copy'; pc.drawImage(OBS.video, 0, 0, pw, ph);
  if (VIS.recMaskCv) { pc.globalCompositeOperation = 'destination-in'; pc.imageSmoothingEnabled = true; pc.drawImage(VIS.recMaskCv, 0, 0, pw, ph); }
  else { pc.clearRect(0, 0, pw, ph); }
  pc.globalCompositeOperation = 'source-over';
  noStroke(); fill(0); rect(x, y, w, h);
  ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(VIS.pvCv, 0, 0, w, h); ctx.restore();
  // 左下角：完整镜头小画面
  { const sw = Math.min(240, (x - area.x) - 20) > 120 ? Math.min(240, x - area.x - 20) : 200, sh = sw * h / w, sx2 = area.x, sy2 = area.y + area.h - sh - 4;
    ctx.save(); ctx.globalAlpha = 0.95; ctx.translate(sx2 + sw, sy2); ctx.scale(-1, 1); ctx.drawImage(OBS.video, 0, 0, sw, sh); ctx.restore();
    stroke(...C.faint); noFill(); rect(sx2, sy2, sw, sh); noStroke(); fill(...C.dim); textAlign(LEFT, BOTTOM); textSize(10); text('CAMERA', sx2, sy2 - 4); textAlign(CENTER, TOP); }
  stroke(...C.faint); noFill(); rect(x, y, w, h);
  if (VIS.box && VIS.ok) {
    const b = VIS.box, bx = x + (1 - b.x - b.w) * w, by = y + b.y * h;
    stroke(...C.ink); strokeWeight(1); noFill(); rect(bx, by, b.w * w, b.h * h);
    const p = Math.min(1, VIS.found / CFG.plantLockSeconds);
    noStroke(); fill(...C.ink); rect(bx, by + b.h * h + 5, b.w * w * p, 2);
  }
  noStroke(); textAlign(CENTER, TOP); textSize(13);
  let msg = 'Hold a plant up to the camera', col = C.paper;
  if (VIS.needClear) { msg = `Visitor plant ${VIS.lastAdded} added to the index. Take it away, then show the next plant.`; col = C.ink; }
  else if (VIS.ok) { msg = 'Plant found. Hold it there…'; col = C.ink; }
  else if ((VIS.skinFrac || 0) > 0.03) msg = 'A person is in view. People are not analysed. Show me a plant.';
  fill(...col); text(msg, area.x + area.w / 2, y + h + 14);
  textSize(10); fill(...C.dim);
  text(`plant ${((VIS.plantFrac || 0) * 100).toFixed(0)}%   ·   person (excluded) ${((VIS.skinFrac || 0) * 100).toFixed(0)}%`, area.x + area.w / 2, y + h + 34);
}

/* =========================================================================
   陈列页：所有样本同时播放
   ========================================================================= */
function drawIndex() {
  const n = specimens.length;
  indexCells = [];
  if (!n) { noStroke(); fill(...C.dim); textAlign(CENTER, CENTER); textSize(12); text('NO SPECIMENS\nDrop video files into the window, or register them in config.js', area.x + area.w / 2, area.y + area.h / 2); return; }
  const gap = 12, cap = 18;
  // 左侧：提取出的植物（去背景）；右侧：样本陈列
  const exOn = EXT.ready && window.EXTRACTION && window.EXTRACTION.enabled !== false;
  const colW = exOn ? Math.max(230, Math.min(430, area.w * 0.28)) : 0;
  const G = { x: area.x + (colW ? colW + 30 : 0), y: area.y, w: area.w - (colW ? colW + 30 : 0), h: area.h };
  // 上下滚动的陈列：列数固定为舒适的宽度，行数不限
  const cols = Math.max(2, Math.min(n, Math.round((G.w + gap) / (CFG.indexCellWidth + gap))));
  const rows = Math.ceil(n / cols), cw = (G.w - gap * (cols - 1)) / cols;
  const tot = cols * cw + (cols - 1) * gap, x0 = G.x + (G.w - tot) / 2;
  const cellH0 = cw * 16 / 9, contentH = rows * (cellH0 + cap) + (rows - 1) * gap;
  IDX.max = Math.max(0, contentH - G.h);
  if (IDX.target != null) { IDX.y += (IDX.target - IDX.y) * 0.12; if (Math.abs(IDX.target - IDX.y) < 0.5) { IDX.y = IDX.target; IDX.target = null; } }
  IDX.y = Math.max(0, Math.min(IDX.max, IDX.y)); IDX.G = G; IDX.cols = cols; IDX.rowH = cellH0 + cap + gap;
  hoverCell = -1;
  const ctx = drawingContext;
  ctx.save(); ctx.beginPath(); ctx.rect(G.x - 4, G.y - 2, G.w + 8, G.h + 4); ctx.clip();
  for (let i = 0; i < n; i++) {
    const sp = specimens[i], col = i % cols, row = Math.floor(i / cols);
    const ch = sp.ready ? cw * sp.h / sp.w : cw * 16 / 9;
    const cellH = cw * 16 / 9;
    const y0 = G.y - IDX.y + (contentH < G.h ? (G.h - contentH) / 2 : 0);
    const r = { x: x0 + col * (cw + gap), y: y0 + row * (cellH + cap + gap) + (cellH - ch) / 2, w: cw, h: ch };
    indexCells.push({ r, sp });
    sp.visible = r.y + r.h + cap > G.y && r.y < G.y + G.h;
    if (!sp.visible) continue;
    if (!sp.loadState) prioritize(i);
    const inArea = mouseY >= G.y && mouseY <= G.y + G.h;
    const hv = inArea && mouseX >= r.x && mouseX <= r.x + r.w && mouseY >= r.y && mouseY <= r.y + r.h + cap;
    if (hv) hoverCell = i;
    glowOff();
    if (sp.ready && sp.el.readyState >= 2) {
      // 陈列页：直接画视频，用浏览器的显卡滤镜做统一的黑白档案色调（不再逐像素处理）
      if (FILTER_OK) {
        ctx.filter = `grayscale(1) sepia(${CFG.indexSepia}) contrast(${CFG.indexContrast}) brightness(${(sp.bright || 1).toFixed(3)})`;
        ctx.drawImage(sp.el, r.x, r.y, r.w, r.h); ctx.filter = 'none';
      } else {
        ctx.drawImage(sp.el, r.x, r.y, r.w, r.h);
        gradeComposite(ctx, r.x, r.y, r.w, r.h, 0, CFG.indexSepia, sp.bright || 1);
      }
    }
    if (!(sp.ready && sp.el.readyState >= 2)) { noStroke(); fill(...C.faint, 120); rect(r.x, r.y, r.w, r.h); fill(...C.dim); textAlign(CENTER, CENTER); textSize(9); text(sp.error ? 'CANNOT DECODE' : 'LOADING', r.x + r.w / 2, r.y + r.h / 2); }
    noFill(); stroke(...(hv ? C.paper : C.faint)); strokeWeight(1); rect(r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1);
    noStroke(); textAlign(LEFT, TOP); textSize(9);
    glowOn(); fill(...(hv ? C.paper : C.dim));
    let capt = sp.note || sp.short; const maxW = r.w - (hv ? 46 : 0);
    while (capt.length > 3 && textWidth(capt) > maxW) capt = capt.replace(/…$/, '').slice(0, -1).trimEnd() + '…';
    text(capt, r.x, r.y + r.h + 5);
    if (hv) { fill(...C.paper); textAlign(RIGHT, TOP); text('OPEN ›', r.x + r.w, r.y + r.h + 5); }
    // 下一个自动播放的样本：倒计时细线
    if (CFG.autoSequence && i === nextSeq() && started) {
      const prog = clamp01(modeClock / CFG.indexSeconds);
      fill(...C.ink); rect(r.x, r.y + r.h + 1, r.w * prog, 2);
    }
  }
  glowOff();
  if (CFG.fxEnabled && frameCount % 2 === 0) IDX.grainOff = [Math.random() * 256, Math.random() * 256];
  if (CFG.fxEnabled) {                                  // 胶片颗粒：所有可见视频一次性填充（不再逐个绘制）
    if (!grainPat) grainPat = ctx.createPattern(grainCv, 'repeat');
    ctx.save(); ctx.beginPath();
    for (const c of indexCells) if (c.sp.visible && c.sp.ready) ctx.rect(c.r.x, c.r.y, c.r.w, c.r.h);
    ctx.clip(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = CFG.fxGrain;
    const go = IDX.grainOff || [0, 0]; ctx.translate(-go[0], -go[1]); ctx.fillStyle = grainPat;
    ctx.fillRect(G.x - 4 + go[0] - 256, G.y - 4 + go[1] - 256, G.w + 520, G.h + 520);
    ctx.restore();
  }
  ctx.restore();
  if (IDX.max > 0) {                                  // 滚动条
    const tx = G.x + G.w + 12, th = G.h * G.h / (G.h + IDX.max), ty = G.y + (G.h - th) * (IDX.y / IDX.max);
    noStroke(); fill(...C.faint); rect(tx, G.y, 1, G.h); fill(...C.dim); rect(tx - 1, ty, 3, th);
  }
  if (exOn) drawExtraction({ x: area.x, y: area.y, w: colW, h: area.h });
}

/* =========================================================================
   绘制：页眉 / 档案面板 / 页脚
   ========================================================================= */
function drawHeader() {
  noStroke(); textAlign(LEFT, BASELINE);
  fill(...C.paper); textSize(15); text(CFG.title, 22, 30);
  const tw = textWidth(CFG.title);
  fill(...C.dim); textSize(10); text(CFG.subtitle || '', 22 + tw + 14, 29);
  const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  textAlign(RIGHT, BASELINE);
  const rec = started && !paused;
  fill(...C.dim); text(`OBS-SYS 0.4   ${stamp}   ${rec ? 'REC' : 'PAUSE'}`, width - 36, 29);
  fill(...(rec && Math.floor(millis() / 600) % 2 ? C.ink : C.faint)); circle(width - 26, 25, 7);
  stroke(...C.faint); line(22, 38, width - 22, 38);
}

function row(label, value, x, y, w, vc) {
  noStroke(); textAlign(LEFT, TOP); textSize(10);
  fill(...C.dim); text(label, x, y);
  fill(...(vc || C.paper)); textAlign(RIGHT, TOP); text(value, x + w, y);
}
function section(title, x, y, w) {
  noStroke(); fill(...C.dim); textSize(9); textAlign(LEFT, TOP); text(title, x, y);
  stroke(...C.faint); line(x, y + 14, x + w, y + 14);
  return y + 20;
}

function drawPanel() {
  const x = panel.x, w = panel.w;
  let y = panel.y + 4;
  y = section('SPECIMEN RECORD', x, y, w);
  if (cur) {
    const el = cur.video, sp = cur.spec;
    const rows = [
      ['SPECIMEN', `${sp.id}  (${cur.idx + 1}/${specimens.length})`],
      ['SOURCE', sp.name],
      ['TIME', cur.ready ? `${el.currentTime.toFixed(1)} / ${(el.duration || 0).toFixed(1)} s` : '—'],
      ['OBSERVED', `${fmtT(specClock)}  · loop ${loopCount}`],
      ['CAMERA Δ', CFG.compensateCamera ? `(${sgn(gShift.x, 0)}, ${sgn(gShift.y, 0)}) px` : 'OFF'],
      ['TRACKS', `${trackers.length} active`],
      ['ANNOTATION BASIS', CFG.randomBasis ? 'RANDOM ASSIGNMENT' : 'MOTION FEATURES', CFG.randomBasis ? C.ink : null],
      ['GAZE', hovered ? `${tid(hovered.id)} · ${hovered.attn.toFixed(1)} s` : `total ${totalGaze.toFixed(1)} s`],
    ];
    for (const r of rows) { row(r[0], r[1], x, y, w, r[2]); y += 15; }
  }
  y += 8;

  /* 能量 vs 情绪读数 */
  y = section('MOTION ENERGY E(t)  /  AFFECT READING A(t)', x, y, w);
  const gh = 58;
  stroke(...C.faint); strokeWeight(1); line(x, y + gh, x + w, y + gh);
  drawingContext.setLineDash([1, 4]); line(x, y + gh / 2, x + w, y + gh / 2); drawingContext.setLineDash([]);
  if (energyHist.length < 2) { noStroke(); fill(...C.dim, 150); textSize(9); textAlign(LEFT, CENTER); text('awaiting signal …', x, y + gh / 2 - 8); }
  if (energyHist.length > 1) {
    let mx = 1e-6; for (const e of energyHist) mx = Math.max(mx, e.e);
    const n = energyHist.length, step = w / 359;
    const plot = (fn, col) => {
      stroke(...col); noFill(); beginShape();
      for (let i = 0; i < n; i++) vertex(x + w - (n - 1 - i) * step, y + gh - 4 - fn(energyHist[i]) / mx * (gh - 10));
      endShape();
    };
    strokeWeight(1); plot((e) => e.e, C.cool); plot((e) => e.e * e.p, C.ink);
  }
  y += gh + 4;
  noStroke(); textSize(9); textAlign(LEFT, TOP);
  fill(...C.cool); text('— E motion energy', x, y); fill(...C.ink); text('— A affect reading', x + 120, y);
  fill(...C.dim, 255 * smooth(P, 0.75, 0.9)); textAlign(RIGHT, TOP); text('A(t) = P · E(t)', x + w, y);
  y += 20;

  /* 时间切片 */
  y = section('SLIT-SCAN  x = 0.50', x, y, w);
  const sh = 64;
  drawingContext.save();
  drawingContext.drawImage(slitCv, x, y, w, sh);
  drawingContext.restore();
  stroke(...C.faint); strokeWeight(1); line(x, y + sh + 0.5, x + w, y + sh + 0.5);
  y += sh + 10;

  /* 日志 */
  y = section('OBSERVATION LOG', x, y, w);
  drawLog(x, y, w, panel.y + panel.h - y);
}

function drawLog(x, y0, w, h) {
  const lh = 14; textSize(10); noStroke();
  const tsW = textWidth('[00:00.0] ');
  let yy = y0 + h - lh;
  for (let i = logs.length - 1; i >= 0 && yy > y0; i--) {
    const l = logs[i];
    if (!l.lines || l.lw !== w) { l.lines = wrapText(l.text, w - tsW); l.lw = w; }
    const col = { sys: C.dim, data: C.cool, desc: C.paper, interp: C.amber, proj: C.ink, meta: C.paper }[l.kind];
    const blockTop = yy - (l.lines.length - 1) * lh;
    let remain = Math.floor(l.shown);
    for (let j = 0; j < l.lines.length; j++) {
      const ly = blockTop + j * lh;
      if (ly < y0) { remain -= l.lines[j].length; continue; }
      const seg = l.lines[j].slice(0, Math.max(0, remain)); remain -= l.lines[j].length;
      if (j === 0) { noStroke(); fill(...C.faint.map((v) => v + 40)); textAlign(LEFT, TOP); text(`[${fmtT(l.ts)}]`, x, ly); }
      fill(col[0], col[1], col[2], l.kind === 'meta' ? 255 : 230);
      text(seg, x + tsW, ly);
    }
    if (l.kind === 'meta') { stroke(...C.paper, 90); line(x + tsW - 6, Math.max(y0, blockTop + 1), x + tsW - 6, yy + lh - 3); noStroke(); }
    yy = blockTop - lh - 3;
  }
}

/* 中英混排换行：中文逐字、英文按词 */
function wrapText(str, maxW) {
  const toks = str.match(/[⺀-鿿＀-￯　-〿]|[^\s⺀-鿿＀-￯　-〿]+|\s+/g) || [];
  const out = []; let line = '';
  for (const t of toks) {
    if (textWidth(line + t) > maxW && line.trim()) { out.push(line); line = t.trimStart(); }
    else line += t;
  }
  if (line) out.push(line);
  return out;
}
function drawWrapped(str, x, y, w, lh) {
  textAlign(LEFT, TOP);
  wrapText(str, w).forEach((l, i) => text(l, x, y + i * lh));
}

function drawFooter() {
  const y = height - 40, W = Math.min(width - 44, 640), cw = W / 4, x0 = (width - W) / 2;
  for (let i = 0; i < 4; i++) {
    const x = x0 + i * cw, prog = clamp01(P * 4 - i), on = i === phase;
    noStroke(); fill(...C.faint); rect(x, y, cw - 8, 2);
    fill(...(i === 3 ? C.ink : i === 2 ? C.amber : i === 1 ? C.paper : C.cool)); rect(x, y, (cw - 8) * prog, 2);
    fill(...(on ? C.paper : C.dim)); textSize(9); textAlign(LEFT, TOP);
    text(LEX.phases[i], x, y + 8);
  }
  fill(...C.dim); textSize(9); textAlign(RIGHT, TOP);
  text(`P ${P.toFixed(2)}  ·  ${fmtT(clock)}`, x0 - 18, y + 8);
  textAlign(LEFT, TOP); fill(...C.faint.map((v) => v + 50));
  text('G parameters   H hide   I panel', x0 + W + 18, y + 8);
}

/* 不显示档案面板时：左下角是运动/情绪曲线与记录，右下角是最新几行日志 —— 都放在画面两侧的空白里 */
let infoRects = [];
function sideInfoRects() {
  const lm = vp.x - area.x - 24, rm = area.x + area.w - (vp.x + vp.w) - 24;
  const r = [];
  if (lm > 140) r.push({ k: 'graph', x: area.x, y: vp.y + vp.h - 74, w: Math.min(240, lm), h: 74 });
  if (lm > 140 && OBS.state !== 'off') { const w = Math.min(220, lm), h = w * 0.75 + 66; r.push({ k: 'observer', x: area.x, y: vp.y + vp.h - 74 - h - 20, w, h }); }
  if (rm > 160) r.push({ k: 'log', x: area.x + area.w - Math.min(300, rm), y: vp.y + vp.h - 96, w: Math.min(300, rm), h: 96 });
  return r;
}
function drawSideInfo() {
  for (const r of infoRects) {
    if (r.k === 'observer') { drawObserverPanel(r); continue; }
    if (r.k === 'graph') {
      const gh = 34, gy = r.y + 4;
      stroke(...C.faint); strokeWeight(1); line(r.x, gy + gh, r.x + r.w, gy + gh);
      if (energyHist.length > 1) {
        let mx = 1e-6; for (const e of energyHist) mx = Math.max(mx, e.e);
        const n = energyHist.length, step = r.w / 359;
        const plot = (fn, col) => { stroke(...col); noFill(); beginShape(); for (let i = 0; i < n; i++) vertex(r.x + r.w - (n - 1 - i) * step, gy + gh - fn(energyHist[i]) / mx * (gh - 4)); endShape(); };
        plot((e) => e.e, C.cool); plot((e) => e.e * e.p, C.ink);
      }
      noStroke(); textSize(9); textAlign(LEFT, TOP);
      fill(...C.cool); text('— motion E', r.x, gy + gh + 6); fill(...C.ink); text('— affect A', r.x + 74, gy + gh + 6);
      fill(...C.dim, 255 * smooth(P, 0.75, 0.9)); text('A = P · E', r.x + 148, gy + gh + 6);
      fill(...C.dim); text(`${cur.spec.name}   ${cur.video.currentTime.toFixed(1)} / ${isFinite(cur.video.duration) ? (cur.video.duration || 0).toFixed(1) + ' s' : 'live'}   ${trackers.length} tracks`, r.x, gy + gh + 22);
    } else {
      const lh = 13; textSize(9); noStroke();
      let yy = r.y + r.h - lh;
      for (let i = logs.length - 1; i >= 0 && yy >= r.y; i--) {
        const l = logs[i];
        if (!l.wl || l.wlw !== r.w) { l.wl = wrapText(l.text, r.w); l.wlw = r.w; }
        const col = { sys: C.dim, data: C.cool, desc: C.paper, interp: C.amber, proj: C.ink, meta: C.paper }[l.kind];
        const age = logs.length - 1 - i, a = Math.max(0.25, 1 - age * 0.18);
        let remain = Math.floor(l.shown);
        const top = yy - (l.wl.length - 1) * lh;
        l.wl.forEach((ln, j) => {
          const seg = ln.slice(0, Math.max(0, remain)); remain -= ln.length;
          if (top + j * lh >= r.y) { fill(col[0], col[1], col[2], 230 * a); textAlign(RIGHT, TOP); text(seg, r.x + r.w, top + j * lh); }
        });
        yy = top - lh - 2;
      }
    }
  }
}

/* ---------- 复核 AUDIT ---------- */
function drawAudit() {
  if (!audit.active || !audit.snap) return;
  const a = Math.min(1, audit.t / 1.2) * Math.min(1, (CFG.auditSeconds - audit.t) / 1.0);
  const sn = audit.snap;
  noStroke(); fill(...C.bg, 150 * a); rect(vp.x, vp.y, vp.w, vp.h);
  const w = Math.min(vp.w - 30, 470), h = 262;
  push();
  translate(vp.x + vp.w / 2, vp.y + vp.h / 2); rotate(-0.035);
  fill(...C.bg, 235 * a); rect(-w / 2, -h / 2, w, h);
  stroke(...C.ink, 255 * a); strokeWeight(2); noFill(); rect(-w / 2, -h / 2, w, h);
  strokeWeight(1); rect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10);
  noStroke(); textAlign(LEFT, TOP);
  let y = -h / 2 + 18; const x = -w / 2 + 20;
  const T = (s, c, sz = 10, dy = 15) => { fill(...c, 255 * a); textSize(sz); text(s, x, y); y += dy; };
  T(`AUDIT  #${audit.n}`, C.ink, 16, 26);
  const es = sn.es.map((v) => (v == null ? '—' : v.toFixed(2)));
  T('MEAN MOTION ENERGY BY PHASE', C.dim);
  T(LEX.phases.map((n, i) => `${n} ${es[i]}`).join('   ') + `   (Δ ${(sn.dE * 100).toFixed(0)}%)`, C.paper, 9, 20);
  T('AFFECT TERMS LOGGED', C.dim);
  T(LEX.phases.map((n, i) => `${n} ${sn.words[i]}`).join('   '), C.paper, 9, 20);
  const cf = sn.conf.filter((v) => v != null);
  T('MEAN CONFIDENCE', C.dim);
  T(cf.length ? `${cf[0].toFixed(2)} → ${cf[cf.length - 1].toFixed(2)}   (rose with viewing time)` : '—', C.paper, 10, 24);
  const unchanged = sn.dE < 0.25;
  T(unchanged ? 'FINDING: specimen motion shows no significant change.' : `FINDING: motion energy varied by ${(sn.dE * 100).toFixed(0)}%;`, C.paper, 11, 16);
  T(unchanged ? 'THE SPECIMEN DID NOT CHANGE. THE DESCRIPTION DID.' : `AFFECT TERMS ${sn.words[0] + sn.words[1]} → ${sn.words[2] + sn.words[3]}. THE LANGUAGE CHANGED FASTER.`, C.dim, 9, 26);
  T('SOURCE OF AFFECT:   □ PLANT   □ IMAGE PROCESSING   □ OBSERVER', C.ink, 11, 16);
  pop();
}

function drawIntro() {
  glowOff(); noStroke(); fill(...C.bg); rect(0, 0, width, height);
  const cx = width / 2;
  // 标题：用标题字体一笔一笔「写」出来
  const tb = drawWrittenTitle(cx, height / 2 - 150);
  const a = tb.done;                                  // 标题写完后，其余文字才淡入
  let y = tb.bottom + 34;
  glowOn(); textAlign(CENTER, CENTER); textSize(13);
  for (const l of LEX.intro) { fill(C.paper[0], C.paper[1], C.paper[2], 255 * smooth(a, 0, 0.6)); text(l, cx, y); y += 22; }
  y += 18;
  const blink = Math.floor(millis() / 700) % 2, b = smooth(a, 0.4, 1);
  if (!media.startable && !media.finished) { fill(C.cool[0], C.cool[1], C.cool[2], 255 * Math.max(0.35, b)); text(`LOADING SPECIMENS  ${media.done} / ${Math.min(media.total, 1 + CFG.startAfter)}`, cx, y); y += 44; }
  else { const c = blink ? C.paper : C.dim; fill(c[0], c[1], c[2], 255 * b); text('[ CLICK TO BEGIN OBSERVATION ]', cx, y); y += 44; }
  fill(C.dim[0], C.dim[1], C.dim[2], 255 * b); textSize(10); text(LEX.introFoot, cx, y);
  if (!specimens.length) { y += 24; fill(...C.ink); text('No specimens. Drop a video into the window or register one in config.js.', cx, y); }
  glowOff();
}

/* =========================================================================
   开屏标题：书写动画
   字体优先级：assets/fonts/ 中的字体文件 → 电脑上已安装的字体 → 备用字体（Google Fonts）
   每个字母先由一支发光的笔描出轮廓，再由墨色填满（从晕开到清晰）
   ========================================================================= */
let TITLE = { done: 0, ready: false, family: null, source: '', t0: 0, built: null };
async function loadTitleFont() {
  const F = window.TITLE_FONT || {};
  if (F.glyphs) { try { await loadScript(F.glyphs); } catch (e) { /* 没有字形数据：使用扫掠方式 */ } }
  const face = async (src) => { const ff = new FontFace('PE-Title', src); await ff.load(); document.fonts.add(ff); };
  if (F.file) {
    try {
      const u = (await mediaURL(F.file)) || (location.protocol !== 'file:' ? F.file : null);
      if (u) { await face(await (await fetch(u)).arrayBuffer()); TITLE.family = 'PE-Title'; TITLE.source = 'file'; }
    } catch (e) { /* 没有字体文件 */ }
  }
  if (!TITLE.family && F.local && F.local.length) {
    try { await face(F.local.map((n) => `local("${n}")`).join(', ')); TITLE.family = 'PE-Title'; TITLE.source = 'installed'; } catch (e) { /* 未安装 */ }
  }
  if (!TITLE.family && F.fallback) {
    try { await document.fonts.load(`64px "${F.fallback}"`); if (document.fonts.check(`64px "${F.fallback}"`)) { TITLE.family = F.fallback; TITLE.source = 'fallback'; } } catch (e) { /* 离线 */ }
  }
  if (!TITLE.family) { TITLE.family = 'Georgia, serif'; TITLE.source = 'serif'; }
  TITLE.ready = true; TITLE.t0 = millis();
}

function buildTitle() {
  const F = window.TITLE_FONT || {};
  const lines = (F.text || 'Encyclopedia of\nPlant Emotions').split('\n');
  const size = Math.max(36, Math.min(width * 0.068, 104));
  const pd = pixelDensity() || window.devicePixelRatio || 1, lh = size * 1.18, padY = size * 0.6;
  const W = Math.ceil(width), H = Math.ceil(lines.length * lh + padY * 2);
  const mk = () => { const c = document.createElement('canvas'); c.width = W * pd; c.height = H * pd; const x = c.getContext('2d'); x.scale(pd, pd); return [c, x]; };
  const [fillCv, fx] = mk(), [lineCv, lx] = mk();
  const font = `${size}px ${TITLE.family.includes(',') ? TITLE.family : '"' + TITLE.family + '"'}`;
  for (const x of [fx, lx]) { x.font = font; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; }
  fx.fillStyle = `rgb(${C.paper.join(',')})`;
  lx.strokeStyle = `rgb(${C.cool.join(',')})`; lx.lineWidth = Math.max(0.8, size / 70); lx.lineJoin = 'round';
  const glyphs = [];
  lines.forEach((ln, li) => {
    const total = fx.measureText(ln).width, x0 = (W - total) / 2, base = padY + li * lh + size * 0.86;
    fx.fillText(ln, x0, base); lx.strokeText(ln, x0, base);
    for (let i = 0; i < ln.length; i++) {
      if (ln[i] === ' ') continue;
      const gx = x0 + fx.measureText(ln.slice(0, i)).width, gw = fx.measureText(ln[i]).width;
      glyphs.push({ x: gx - size * 0.25, y: base - size * 1.05, w: gw + size * 0.5, h: size * 1.45 });
    }
  });
  TITLE.built = { fillCv, lineCv, glyphs, W, H, size, key: width + 'x' + height + TITLE.family };
}

/* 有字形轮廓数据时：沿字体真实的笔画轮廓逐点描写，笔尖就是当前正在画的点 */
function buildTitlePaths() {
  const G = window.TITLE_GLYPHS, F = window.TITLE_FONT || {};
  const lines = (F.text || 'Encyclopedia of\nPlant Emotions').split('\n');
  const size = Math.max(40, Math.min(width * 0.075, 118)), k = size / G.upem, lh = size * 1.22;
  const mctx = document.createElement('canvas').getContext('2d');
  mctx.font = `${size}px ${TITLE.family.includes(',') ? TITLE.family : '"' + TITLE.family + '"'}`;
  const glyphs = [];
  let maxW = 0;
  lines.forEach((ln, li) => {
    // 字距：用浏览器排版（包含字体自带的字偶距）；测量失败时用字形本身的宽度
    let total = mctx.measureText(ln).width;
    const advSum = [...ln].reduce((a, ch) => a + ((G.chars[ch] && G.chars[ch].adv) || G.upem * 0.3) * k, 0);
    const useMeasure = total > advSum * 0.6 && total < advSum * 1.4;
    if (!useMeasure) total = advSum;
    maxW = Math.max(maxW, total);
    let acc = 0;
    [...ln].forEach((ch, i) => {
      const g = G.chars[ch];
      const x = useMeasure ? mctx.measureText(ln.slice(0, i)).width : acc;
      acc += ((g && g.adv) || G.upem * 0.3) * k;
      if (!g || ch === ' ') return;
      let len = 0; for (const c of g.c) for (let j = 2; j < c.length; j += 2) len += Math.hypot(c[j] - c[j - 2], c[j + 1] - c[j - 1]);
      glyphs.push({ ch, g, x, line: li, total, path: new Path2D(g.d), len });
    });
  });
  const H = lines.length * lh + size * 0.5;
  TITLE.paths = { glyphs, size, k, lh, H, key: width + 'x' + height };
}
function drawTitlePaths(cx, top) {
  if (!TITLE.paths || TITLE.paths.key !== width + 'x' + height) buildTitlePaths();
  const T = TITLE.paths, ctx = drawingContext, t = (millis() - TITLE.t0) / 1000;
  const step = (window.TITLE_FONT && window.TITLE_FONT.letterSeconds) || 0.28;
  let last = 0;
  T.glyphs.forEach((gl, i) => {
    const s0 = 0.1 + i * step, dur = 0.22 + Math.min(0.28, gl.len / 8000);   // 笔画越长写得越久
    const po = clamp01((t - s0) / dur), pf = clamp01((t - s0 - dur * 0.7) / 0.35);
    last = Math.max(last, s0 + dur * 0.7 + 0.35);
    if (po <= 0) return;
    const bx = cx - gl.total / 2 + gl.x, by = top + T.size * 0.95 + gl.line * T.lh;
    ctx.save(); ctx.translate(bx, by); ctx.scale(T.k, -T.k);
    // 1 笔画：按书写顺序逐段描出轮廓
    let budget = po * gl.len, nib = null;
    ctx.lineWidth = 1.3 / T.k; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(${C.cool.join(',')},${0.95 - 0.55 * pf})`;
    ctx.shadowColor = `rgba(${C.ink.join(',')},0.8)`; ctx.shadowBlur = 8;
    for (const c of gl.g.c) {
      if (budget <= 0) break;
      ctx.beginPath(); ctx.moveTo(c[0], c[1]);
      for (let j = 2; j < c.length; j += 2) {
        const seg = Math.hypot(c[j] - c[j - 2], c[j + 1] - c[j - 1]);
        if (budget < seg) { const f = budget / seg; nib = [c[j - 2] + (c[j] - c[j - 2]) * f, c[j - 1] + (c[j + 1] - c[j - 1]) * f]; ctx.lineTo(nib[0], nib[1]); budget = 0; break; }
        ctx.lineTo(c[j], c[j + 1]); budget -= seg;
      }
      ctx.stroke();
    }
    // 2 墨色：沿同一字形填满，从晕开到清晰
    if (pf > 0) {
      ctx.fillStyle = `rgba(${C.paper.join(',')},${0.2 + 0.8 * pf})`;
      // 写完后保留一层柔和的蓝色光晕（外圈大而淡 + 内圈小而亮）
      ctx.shadowColor = `rgba(${C.ink.join(',')},${(window.TITLE_FONT && window.TITLE_FONT.glow) || 0.55})`; ctx.shadowBlur = 22 + 10 * (1 - pf);
      ctx.fill(gl.path);
      ctx.shadowColor = `rgba(${C.cool.join(',')},0.8)`; ctx.shadowBlur = 6;
      ctx.fill(gl.path);
    }
    ctx.restore();
    if (nib && po < 1) {                           // 笔尖：正在写的那一点
      const nx = bx + nib[0] * T.k, ny = by - nib[1] * T.k;
      ctx.save(); ctx.shadowColor = `rgba(${C.ink.join(',')},1)`; ctx.shadowBlur = 14;
      ctx.fillStyle = `rgb(${C.paper.join(',')})`; ctx.beginPath(); ctx.arc(nx, ny, Math.max(1.6, T.size / 48), 0, 7); ctx.fill(); ctx.restore();
    }
  });
  TITLE.done = clamp01((t - last) / 0.6 + 0.0001);
  return { bottom: top + T.H, done: TITLE.done };
}

function drawWrittenTitle(cx, top) {
  if (!TITLE.ready) return { bottom: top + 120, done: 0 };
  if (window.TITLE_GLYPHS) return drawTitlePaths(cx, top);
  if (!TITLE.built || TITLE.built.key !== width + 'x' + height + TITLE.family) buildTitle();
  const B = TITLE.built, ctx = drawingContext, t = (millis() - TITLE.t0) / 1000;
  const step = (window.TITLE_FONT && window.TITLE_FONT.letterSeconds) || 0.22;
  const ox = cx - B.W / 2, oy = top;
  const reveal = (g, p) => {                       // 斜向推进的笔锋（像一笔划过）
    const sl = g.h * 0.35, d = p * (g.w + sl);
    ctx.beginPath();
    ctx.moveTo(ox + g.x - 1, oy + g.y); ctx.lineTo(ox + g.x + d, oy + g.y);
    ctx.lineTo(ox + g.x + d - sl, oy + g.y + g.h); ctx.lineTo(ox + g.x - 1, oy + g.y + g.h); ctx.closePath();
  };
  let last = 0;
  B.glyphs.forEach((g, i) => {
    const s0 = 0.4 + i * step;
    const po = clamp01((t - s0) / 0.8), pf = clamp01((t - s0 - 0.55) / 1.0);
    last = s0 + 1.6;
    if (po > 0) {                                  // 1 轮廓：发光的笔描出字形
      ctx.save(); reveal(g, po); ctx.clip();
      ctx.shadowColor = `rgba(${C.ink.join(',')},0.8)`; ctx.shadowBlur = 10;
      ctx.globalAlpha = 0.9 * (1 - 0.6 * pf);
      ctx.drawImage(B.lineCv, ox, oy, B.W, B.H);
      ctx.restore();
      if (po < 1) {                                // 笔尖
        const sl = g.h * 0.35, d = po * (g.w + sl), fy = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 9 + i));
        const nx = ox + g.x + d - sl * fy, ny = oy + g.y + g.h * fy;
        ctx.save(); ctx.shadowColor = `rgba(${C.ink.join(',')},1)`; ctx.shadowBlur = 16;
        ctx.fillStyle = `rgb(${C.paper.join(',')})`; ctx.beginPath(); ctx.arc(nx, ny, Math.max(1.5, B.size / 45), 0, 7); ctx.fill(); ctx.restore();
      }
    }
    if (pf > 0) {                                  // 2 墨色：从晕开到清晰
      ctx.save(); reveal(g, pf); ctx.clip();
      ctx.shadowColor = `rgba(${C.cool.join(',')},0.7)`; ctx.shadowBlur = 4 + 18 * (1 - pf);
      ctx.globalAlpha = 0.25 + 0.75 * pf;
      ctx.drawImage(B.fillCv, ox, oy, B.W, B.H);
      ctx.restore();
    }
  });
  return { bottom: oy + B.H, done: clamp01((t - last) / 1.2 + 0.0001) };
}

/* =========================================================================
   载入素材：优先读取打包好的 .js 数据文件（videos/*.js、assets/*.js），
   在内存中还原为 blob —— 这样直接双击 index.html 也能读取视频画面。
   没有 .js 时（例如通过服务器运行、新增的 mp4 尚未打包），直接使用 mp4 / png。
   ========================================================================= */
function loadScript(src) {
  return new Promise((res, rej) => {
    const el = document.createElement('script'); el.src = src;
    el.onload = () => { el.remove(); res(); }; el.onerror = () => { el.remove(); rej(); };
    document.body.appendChild(el);
  });
}
async function mediaURL(path) {
  const name = path.split('/').pop(), js = path.replace(/\.[^.\/]+$/, '.js');
  try { await loadScript(js); } catch (e) { return null; }
  const data = window.__MEDIA && window.__MEDIA[name];
  if (!data) return null;
  delete window.__MEDIA[name];
  let blob;
  try { blob = await (await fetch(data)).blob(); }
  catch (e) {                                   // 部分浏览器不允许 fetch data:，手动解码
    const [head, b64] = data.split(','), bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    blob = new Blob([u8], { type: head.slice(5, head.indexOf(';')) });
  }
  return URL.createObjectURL(blob);
}
async function loadMedia() {
  media = { total: specimens.length + 1, done: 0, finished: false, startable: false, begun: true };
  const local = location.protocol === 'file:';
  let missing = 0;
  const E = window.EXTRACTION;
  if (E && E.file) {
    const u = await mediaURL(E.file); if (u) E.file = u; else if (local) missing++;
    if (E.depth) { const d = await mediaURL(E.depth); if (d) E.depth = d; }
    loadExtraction();
  }
  media.done++;
  // 按需载入：屏幕上看得到的、即将打开的视频优先；前几个载完就可以开始，其余在后台继续
  const loadOne = async (i) => {
    const sp = specimens[i];
    if (sp.loadState) return; sp.loadState = 'loading';
    if (!sp.file.startsWith('blob:')) { const u = await mediaURL(sp.file); if (u) sp.file = u; else if (local) missing++; }
    if (!(local && !sp.file.startsWith('blob:'))) prepareSpecimen(sp, i);
    sp.loadState = 'done'; media.done++;
    if (media.done >= Math.min(media.total, 1 + CFG.startAfter)) media.startable = true;
    if (pendingOpen === i && sp.el) { pendingOpen = -1; openSpecimen(i); }
  };
  const worker = async () => {
    for (;;) {
      let i = loadQueue.findIndex((k) => !specimens[k].loadState);
      if (i < 0) break;
      const k = loadQueue.splice(i, 1)[0];
      await loadOne(k);
    }
  };
  loadQueue = specimens.map((_, i) => i);
  await Promise.all([worker(), worker()]);
  media.finished = true;
  if (local && missing >= specimens.length) { needFolder = true; setupFolderPicker(); }   // 数据文件缺失时的后备方案
}

/* 后备：直接从文件打开（file://）且没有打包数据时：选择一次项目文件夹，视频以本地 blob 方式载入，浏览器即允许读取画面 */
function setupFolderPicker() {
  const box = document.getElementById('folderPick');
  box.classList.remove('hidden');
  const inp = box.querySelector('input');
  inp.addEventListener('change', () => {
    const byName = {};
    for (const f of inp.files) byName[f.name.toLowerCase()] = f;
    const base = (p) => p.split('/').pop().toLowerCase();
    let found = 0;
    specimens.forEach((sp) => { const f = byName[base(sp.file)]; if (f) { sp.file = URL.createObjectURL(f); found++; } });
    specimens = specimens.filter((sp) => sp.file.startsWith('blob:'));
    specimens.forEach((sp, i) => prepareSpecimen(sp, i));
    const E = window.EXTRACTION;
    if (E && E.file && byName[base(E.file)]) { E.file = URL.createObjectURL(byName[base(E.file)]); loadExtraction(); }
    if (!found) { box.querySelector('.msg').textContent = 'No videos found in that folder. Please select the plant-emotions project folder.'; return; }
    box.classList.add('hidden');
    needFolder = false;
    addLog(`${found} specimens loaded from local folder`, 'sys');
  });
}

function drawBlockedNote() {
  glowOff(); noStroke(); textFont(FONT); textStyle(NORMAL); textAlign(CENTER, BOTTOM); textSize(12);
  const msg = 'This browser does not allow the video analysis when the page is opened from a file. Please open index.html in Chrome.';
  const w = textWidth(msg) + 30;
  fill(...C.bg, 230); rect(width / 2 - w / 2, height - 92, w, 28);
  fill(...C.cool); text(msg, width / 2, height - 70);
}
function drawBlocked() {
  glowOff(); noStroke(); fill(...C.bg); rect(0, 0, width, height);
  glowOn(); textAlign(CENTER, CENTER); fill(...C.paper); textSize(15);
  text('Please open this page through the local server', width / 2, height / 2 - 60);
  fill(...C.cool); textSize(12);
  text('请不要直接双击 index.html —— 浏览器会禁止读取视频画面', width / 2, height / 2 - 28);
  fill(...C.paper); textSize(12);
  text('macOS：双击 start.command        Windows：双击 start.bat', width / 2, height / 2 + 6);
  text('或在终端运行  python3 tools/serve.py  然后打开  http://localhost:8000', width / 2, height / 2 + 30);
  glowOff();
}

function drawToast(dt) {
  if (toast.t <= 0) return;
  toast.t -= dt;
  textSize(11); const w = textWidth(toast.text) + 24;
  noStroke(); fill(...C.bg, 230 * Math.min(1, toast.t)); rect(width / 2 - w / 2, 54, w, 26);
  fill(...C.paper, 255 * Math.min(1, toast.t)); textAlign(CENTER, CENTER); text(toast.text, width / 2, 67);
}
const say = (s) => { toast.text = s; toast.t = 2.2; };

function drawDropHint() {
  noFill(); stroke(...C.ink); strokeWeight(2); drawingContext.setLineDash([8, 6]);
  rect(12, 12, width - 24, height - 24); drawingContext.setLineDash([]);
  noStroke(); fill(...C.bg, 220); rect(width / 2 - 230, height / 2 - 30, 460, 60);
  fill(...C.paper); textAlign(CENTER, CENTER); textSize(13);
  text('DROP VIDEO TO CREATE A SPECIMEN RECORD', width / 2, height / 2);
}

/* =========================================================================
   交互
   ========================================================================= */
function begin() {
  if (started) return;
  started = true; lastPhase = -1;
  addLog('OBSERVATION BEGINS', 'sys');
  if (CFG.observerCamera) startCamera();
  if (cur && cur.ready) cur.video.play().catch(() => {});
}

function mouseDragged() {
  if (EXT.drag) {
    const dx = mouseX - EXT.drag.x, dy = mouseY - EXT.drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) EXT.drag.moved = true;
    EXT.yaw += dx * 0.01; EXT.yawBase = EXT.yaw - 0.8 * Math.sin(EXT.autoT * 1.4); EXT.pitch = Math.max(-0.9, Math.min(0.9, EXT.pitch + dy * 0.008));
    EXT.drag.x = mouseX; EXT.drag.y = mouseY;
    return false;
  }
}
function mouseReleased() {
  if (EXT.drag) {
    const clicked = !EXT.drag.moved;
    EXT.drag = null;
    if (clicked && mode === 'index' && EXT.idx >= 0) openSpecimen(EXT.idx, EXT.rect);
  }
}

function mousePressed(e) {
  if (e && e.target && e.target.id !== 'stage') return;
  if (needFolder) return;
  if (!started) { if (media.startable || media.finished) begin(); return; }
  for (const b of navBtns) if (mouseX >= b.x && mouseX <= b.x + b.w && mouseY >= b.y && mouseY <= b.y + b.h) { b.fn(); return; }
  if (mode === 'index') {
    if (EXT.hover && EXT.idx >= 0) { EXT.drag = { x: mouseX, y: mouseY, moved: false }; return; }
    if (hoverCell >= 0) openSpecimen(hoverCell, indexCells[hoverCell].r);
    return;
  }
  if (!cur || !cur.ready || transit) return;
  if (mouseX < vp.x || mouseX > vp.x + vp.w || mouseY < vp.y || mouseY > vp.y + vp.h) return;
  if (hovered) return;
  const s = vp.w / probe.w;
  const px = (mouseX - vp.x + stab.x) / s, py = (mouseY - vp.y + stab.y) / s;
  const manual = trackers.filter((t) => t.manual);
  if (manual.length >= 6) { const old = manual[0]; trackers.splice(trackers.indexOf(old), 1); }
  const tr = newTracker(px, py, true);
  trackers.push(tr);
  addLog(`Observer designated track ${tid(tr.id)} at (${(px / probe.w * cur.w).toFixed(0)}, ${(py / probe.h * cur.h).toFixed(0)})`, 'sys');
}

/* 屏幕上的导航按钮（鼠标操纵） */
function drawNav() {
  navBtns = [];
  const y = area.y - 26;
  let x = area.x;
  textSize(10); textAlign(LEFT, CENTER);
  const btn = (label, fn, on) => {
    textSize(12); const w = textWidth(label), hv = mouseX >= x - 4 && mouseX <= x + w + 4 && mouseY >= y && mouseY <= y + 18;
    noStroke(); fill(...(on ? C.ink : hv ? C.paper : C.dim)); text(label, x, y + 9);
    if (hv || on) { stroke(...(on ? C.ink : C.paper), 160); strokeWeight(0.8); line(x, y + 17, x + w, y + 17); noStroke(); }
    navBtns.push({ x: x - 4, y, w: w + 8, h: 18, fn }); x += w + 22;
  };
  btn('Index', () => goIndex(), mode === 'index');
  btn('Let your plant be observed', () => enterVisitor(), mode === 'visitor' || VIS.stage === 'live');
  btn('‹ Previous', () => openSpecimen(mode === 'single' && cur ? cur.idx - 1 : nextSeq() - 1));
  btn('Next ›', () => openSpecimen(mode === 'single' && cur ? cur.idx + 1 : nextSeq()));
  btn(paused ? 'Play' : 'Pause', () => togglePause());
  btn(`Sound ${CFG.sound ? 'on' : 'off'}`, () => { CFG.sound = !CFG.sound; GUI.sync(CFG); }, CFG.sound);
  btn(`Auto ${CFG.autoSequence ? 'on' : 'off'}`, () => { CFG.autoSequence = !CFG.autoSequence; modeClock = 0; specClock = 0; GUI.sync(CFG); }, CFG.autoSequence);
  noStroke(); fill(...C.dim); textAlign(RIGHT, CENTER);
  let info;
  if (mode === 'index') info = CFG.autoSequence ? `INDEX OF ${specimens.length} SPECIMENS   ·   next: ${specimens[nextSeq()] ? specimens[nextSeq()].short : '—'} in ${Math.max(0, CFG.indexSeconds - modeClock).toFixed(0)} s` : `INDEX OF ${specimens.length} SPECIMENS`;
  else if (mode === 'visitor' || !cur) info = 'VISITOR SPECIMEN';
  else if (cur.spec.visitor) info = `visitor plant   ·   recording ${Math.min(CFG.visitorRecordSeconds, (millis() - VIS.startedAt) / 1000).toFixed(0)} / ${CFG.visitorRecordSeconds} s`;
  else info = `${cur.spec.short}   ·   ${cur.idx + 1} / ${specimens.length}` + (CFG.autoSequence && CFG.specimenSeconds > 0 ? `   ·   next in ${Math.max(0, CFG.specimenSeconds - specClock).toFixed(0)} s` : '');
  if (OBS.state === 'on') info += OBS.present ? '   ·   observer present' : '   ·   no observer';
  text(info, area.x + area.w, y + 9);
}
function togglePause() {
  paused = !paused;
  say(paused ? 'PAUSED' : 'RESUMED');
}

function doubleClicked(e) {
  if (e && e.target && e.target.id !== 'stage') return;
  if (mode === 'single' && started && modeClock > 0.8 && !transit) goIndex();
}

function keyPressed(e) {
  const ae = document.activeElement;
  if (ae && /INPUT|SELECT|TEXTAREA/.test(ae.tagName)) return;
  if (needFolder) return;
  if (!started && key !== 'g' && key !== 'G') { if (media.startable || media.finished) begin(); return false; }
  const L = CFG.layers, layerKeys = ['video', 'echo', 'heat', 'trails', 'labels', 'grid'];
  const names = ['SOURCE IMAGE', 'TIME AFTERIMAGE', 'MOTION HEAT', 'TRAJECTORIES', 'ANNOTATIONS', 'GRID'];
  if (key >= '1' && key <= '6') { const i = +key - 1; L[layerKeys[i]] = !L[layerKeys[i]]; say(`${names[i]} ${L[layerKeys[i]] ? 'ON' : 'OFF'}`); }
  else if (key === ' ') togglePause();
  else if (key === 'b' || key === 'B' || keyCode === 27) goIndex();
  else if (key === 'z' || key === 'Z') { CFG.autoSequence = !CFG.autoSequence; modeClock = 0; specClock = 0; say(`AUTO SEQUENCE ${CFG.autoSequence ? 'ON' : 'OFF'}`); }
  else if (keyCode === 13 && mode === 'index') openSpecimen(hoverCell >= 0 ? hoverCell : nextSeq());
  else if (keyCode === RIGHT_ARROW || key === 'n' || key === 'N') openSpecimen(mode === 'single' && cur ? cur.idx + 1 : nextSeq());
  else if (keyCode === LEFT_ARROW) openSpecimen(mode === 'single' && cur ? cur.idx - 1 : nextSeq() - 1);
  else if (key === '[' || key === ']') {
    if (CFG.projectionMode === 'auto') { CFG.projection = P; CFG.projectionMode = 'manual'; }
    CFG.projection = clamp01(CFG.projection + (key === ']' ? 0.05 : -0.05));
    say(`P = ${CFG.projection.toFixed(2)} (MANUAL)`);
  }
  else if (key === 'm' || key === 'M') {
    if (CFG.projectionMode === 'auto') { CFG.projectionMode = 'manual'; CFG.projection = P; }
    else { CFG.projectionMode = 'auto'; clock = CFG.projection * CFG.driftSeconds; }
    say(`PROJECTION MODE: ${CFG.projectionMode.toUpperCase()}`);
  }
  else if (key === 'r' || key === 'R') {
    CFG.randomBasis = !CFG.randomBasis;
    addLog(`Annotation basis switched to ${CFG.randomBasis ? 'RANDOM ASSIGNMENT' : 'MOTION FEATURES'}`, 'sys');
    say(CFG.randomBasis ? 'AFFECT LABELS: RANDOM' : 'AFFECT LABELS: FROM MOTION');
  }
  else if (key === 'a' || key === 'A') startAudit();
  else if (key === 'v' || key === 'V') { if (mode === 'visitor' || VIS.stage === 'live') goIndex(); else enterVisitor(); }
  else if (key === 'o' || key === 'O') { if (OBS.state === 'on') stopCamera(); else startCamera(); }
  else if (key === 'x' || key === 'X') { CFG.fxEnabled = !CFG.fxEnabled; hold = null; say(`EXPERIMENTAL IMAGE ${CFG.fxEnabled ? 'ON' : 'OFF'}`); }
  else if (key === 'g' || key === 'G') GUI.toggle();
  else if (key === 'i' || key === 'I') CFG.showPanel = !CFG.showPanel;
  else if (key === 'h' || key === 'H') showUI = !showUI;
  else if (key === 'c' || key === 'C') { for (const t of trackers) t.hist = []; ghosts = []; probe.clearHeat(); if (cur && cur.ready) resetEcho(gradeCv); say('AFTERIMAGE + TRAILS CLEARED'); }
  else if (key === 's' || key === 'S') { saveCanvas(`plant-emotions_${cur ? cur.spec.short.replace(/\W+/g, '-') : 'index'}_${Date.now()}`, 'png'); say('STILL SAVED'); }
  else if (key === 'l' || key === 'L') exportLog();
  else if (key === 'f' || key === 'F') fullscreen(!fullscreen());
  GUI.sync(CFG);
  if (key === ' ') return false;
}

function onParamChange(k) {
  if (k === 'playbackRate' || k === 'slowWithProjection') applyRate();
  if (k === 'projectionMode' && CFG.projectionMode === 'auto') clock = P * CFG.driftSeconds;
  if (k === 'trackerCount') {
    const auto = trackers.filter((t) => !t.manual);
    while (auto.length > CFG.trackerCount) { const t = auto.pop(); trackers.splice(trackers.indexOf(t), 1); }
  }
}

function exportParams() {
  const json = JSON.stringify(CFG, null, 2);
  download('config-preset.json', json, 'application/json');
  if (navigator.clipboard) navigator.clipboard.writeText(json).catch(() => {});
  say('PARAMETERS EXPORTED (also copied to clipboard)');
}
function exportLog() {
  const lines = logs.map((l) => `[${fmtT(l.ts)}] ${l.kind.toUpperCase().padEnd(6)} ${l.text}`);
  download(`plant-emotions_log_${Date.now()}.txt`, lines.join('\n'), 'text/plain');
  say('LOG EXPORTED');
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- 拖入 / 导入视频 ---------- */
function importFiles(files) {
  const vids = Array.from(files || []).filter((f) => f.type.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(f.name));
  if (!vids.length) return;
  const first = specimens.length;
  vids.forEach((f, i) => {
    const sp = { file: URL.createObjectURL(f), id: `PL-U${String(first + i + 1).padStart(2, '0')}`, name: f.name, note: f.name.replace(/\.[^.]+$/, '') + ' · imported' };
    specimens.push(sp); prepareSpecimen(sp, specimens.length - 1);
  });
  addLog(`${vids.length} temporary specimen(s) imported`, 'sys');
  goIndex();
}
function setupDrop() {
  window.addEventListener('dragover', (e) => { e.preventDefault(); dropActive = true; });
  window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) dropActive = false; });
  window.addEventListener('drop', (e) => { e.preventDefault(); dropActive = false; importFiles(e.dataTransfer.files); });
}
