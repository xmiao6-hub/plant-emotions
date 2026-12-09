/* =========================================================================
   config.js — 参数与样本清单
   运行中按 G 打开参数面板可实时调整；满意后点「导出参数」，
   把得到的 JSON 覆盖下面 CONFIG 中对应的值即可保存为默认值。
   ========================================================================= */

/* ---------- 样本清单：videos/ 文件夹中的视频 ----------
   file: 相对路径；id: 档案编号；name: 原始文件名；note: 档案描述（显示在面板中）
   新增视频：把 mp4 放进 videos/，在这里加一行即可。
   也可以在网页里直接拖入视频文件（临时样本，刷新后消失）。                  */
window.SPECIMENS = [
  { file: 'videos/specimen_12.mp4', id: 'PL-012', name: 'IMG_6617.MOV', note: 'conifer · lawn · morning' },
  { file: 'videos/specimen_08.mp4', id: 'PL-008', name: 'IMG_6637.MOV', note: 'lotus · water surface · plant label' },
  { file: 'videos/specimen_09.mp4', id: 'PL-009', name: 'IMG_6681.MOV', note: 'blue flowers · shrub · glasshouse' },
  { file: 'videos/specimen_01.mp4', id: 'PL-001', name: 'IMG_6606.MOV', note: 'branch · yellow leaves · backlit' },
  { file: 'videos/specimen_02.mp4', id: 'PL-002', name: 'IMG_6607.MOV', note: 'flower cluster · pink-white · bed' },
  { file: 'videos/specimen_03.mp4', id: 'PL-003', name: 'IMG_6610.MOV', note: 'grasses · small asters · from above' },
  { file: 'videos/specimen_04.mp4', id: 'PL-004', name: 'IMG_6611.MOV', note: 'climber · wooden trellis' },
  { file: 'videos/specimen_05.mp4', id: 'PL-005', name: 'IMG_6614.MOV', note: 'weeping branches · needles · steps' },
  { file: 'videos/specimen_06.mp4', id: 'PL-006', name: 'IMG_6624.MOV', note: 'ivy · fallen leaves · kerb' },
  { file: 'videos/specimen_07.mp4', id: 'PL-007', name: 'IMG_6635.MOV', note: 'pinnate leaves · red-brown' },
  { file: 'videos/specimen_10.mp4', id: 'PL-010', name: 'IMG_6639.MOV', note: 'red flowers · broad leaves · pond' },
  { file: 'videos/specimen_11.mp4', id: 'PL-011', name: 'IMG_6616.MOV', note: 'dark pansies · stone planter' },
  { file: 'videos/specimen_13.mp4', id: 'PL-013', name: 'IMG_6618.MOV', note: 'tree crown · thinning leaves · sky' },
  { file: 'videos/specimen_14.mp4', id: 'PL-014', name: 'IMG_6625.MOV', note: 'trailing stems · stone ledge' },
  { file: 'videos/specimen_15.mp4', id: 'PL-015', name: 'IMG_6642.MOV', note: 'white rockrose · plant label' },
  { file: 'videos/specimen_16.mp4', id: 'PL-016', name: 'IMG_6662.MOV', note: 'coneflower · lavender' },
  { file: 'videos/specimen_17.mp4', id: 'PL-017', name: 'IMG_6712.MOV', note: 'asters · stone urn · backlit' },
];

/* ---------- 开屏标题字体：书写动画 ----------
   把你的 Medieval Curl 字体文件（.otf / .ttf / .woff）放进 assets/fonts/，改下面的 file 为文件名，
   然后运行一次 python3 tools/embed_media.py（这样直接双击 index.html 也能读取字体）。
   没有字体文件时：先尝试电脑上已安装的同名字体，再使用备用字体。 */
window.TITLE_FONT = {
  file: null,                             // 公开版本不含商业字体 Medieval Curl，使用备用字体
  glyphs: null,                           // 无字形数据：使用扫掠方式 + 备用字体
  local: ['Medieval Curl', 'MedievalCurlRegular'],
  fallback: 'UnifrakturMaguntia',          // 备用：Google Fonts 上免费的中世纪风格字体（需要联网）
  text: 'Encyclopedia of\nPlant Emotions',   // 开屏书写的文字（\n 换行）
  letterSeconds: 0.06,
  glow: 0.55,                              // 标题的发光强度 0–1                     // 每个字母开始书写的间隔（秒）：越大写得越慢
};

/* ---------- 提取的植物（陈列页左侧） ----------
   assets/ 中预先抠好的单株植物（透明 PNG），以点阵方式呈现。
   换一株：用 tools/extract_plant.py 生成新的 PNG，改 file 与 specimenId。 */
window.EXTRACTION = {
  enabled: true,
  file: 'assets/extract_canna.png',
  depth: 'assets/extract_canna_depth.png',   // 由视频视差推算的深度图（亮 = 近）
  depthScale: 0.42,         // 深度夸张程度
  modelDepth: 0.12,         // 视频推算的前后远近在 3D 模型上的强度（平缓连续，不会把植物切碎）
  modelThickness: 0.24,     // 3D 模型的厚度（相对植株高度）：越大越饱满
  modelColor: 1,            // 3D 模型颜色：1 = 原本的颜色，0 = 蓝银单色
  specimenId: 'PL-010',     // 对应的样本（悬停时连线到它，点击打开它）
  points: 20000,            // 轮廓点数量（越多线条越连续）
};

window.CONFIG = {
  title: 'ENCYCLOPEDIA OF PLANT EMOTIONS',   // 作品名：植物情绪百科全书（显示在页眉与开场）
  subtitle: 'Observation Record', // 副标题

  /* —— 观察者 OBSERVER（摄像头互动，O 键开关） —— */
  observerCamera: true,           // 开始观察时请求使用摄像头
  presenceDrivesProjection: true, // 有人看时投射系数 P 才增长；没人看时回落
  absentDecay: 3,                 // 没人看时 P 回落的速度（相对于增长速度的倍数）
  presenceThreshold: 0.15,        // 判断「有人」的最低动作量；实际阈值会按摄像头噪声自动提高（面板上的白色刻度）
  presenceNoise: 10,              // 摄像头噪声阈值
  presenceHold: 3,                // 最后一次检测到动作后，多少秒内仍视为有人
  observerLogEvery: 9,            // 把观察者写进日志的间隔（秒）

  /* —— 游客植物 LET YOUR PLANT BE OBSERVED（V 键） —— */
  plantGreenness: 0.03,     // 植被指数阈值：越低越容易把东西当成植物（偏黄的叶子可调低到 0.03）
  plantMaskWidth: 320,      // 植物遮罩的分辨率（越高边缘越干净，也越耗资源）
  plantMinArea: 0.025,       // 植物至少占画面的比例，才开始观察
  plantLockSeconds: 1,    // 植物稳定出现多久后开始
  visitorDim: 0.55,         // 观察游客植物时，植物以外画面的压暗程度（0 = 不压暗）
  visitorRecordSeconds: 20, // 录下多少秒的植物，作为新样本加入陈列页（只存在内存里）
  visitorMinRecord: 5,      // 植物提前拿开时，至少录到多少秒才保留
  visitorLostSeconds: 3,    // 植物离开画面多久算拿开
  visitorTimeout: 120,       // 等待多久没有植物就回到陈列页

  /* —— 投射 PROJECTION —— */
  /* —— 展示流程 SEQUENCE —— */
  sound: true,              // 打开单个样本时播放视频原声（陈列页始终静音）
  soundVolume: 0.9,         // 原声音量 0–1
  autoSequence: true,       // 自动播放：先陈列全部样本，再逐个打开，最后回到陈列页（Z 键 / AUTO 按钮）
  indexSeconds: 12,         // 陈列页停留秒数
  indexCellWidth: 190,      // 陈列页每个视频的宽度（像素）；页面上下滚动
  thumbResolution: 170,     // 陈列页缩略画面的调色分辨率
  indexContrast: 1.35,      // 陈列页黑白画面的对比度
  indexSepia: 0.12,         // 陈列页画面的暖色程度（0 = 纯黑白）
  indexMidtone: 0.5,        // 陈列页统一的平均亮度
  startAfter: 3,            // 载完前几个视频就可以开始观看，其余在后台继续载入
  textGlow: false,          // 界面文字发光（关闭更流畅）
  indexPalette: 'archive',  // 陈列页（开场）统一色调：保持单色，打开样本后颜色才回来
  indexColor: 0,            // 陈列页保留的原色比例（0 = 单色）

  projectionMode: 'auto',   // 'auto'：P 随观看时间从 0 增长到 1；'manual'：使用 projection 的值
  projection: 0.0,          // 手动模式下的投射系数 P（0 = 纯测量，1 = 完全投射）
  driftSeconds: 180,        // 自动模式下 P 从 0 到 1 所需的秒数（展览可设 300–600）
  gazeGain: 0.45,           // 鼠标停留（注视）对单个追踪点额外增加的投射量
  gazeDecay: 25,            // 注视效果衰减的时间常数（秒）
  auditDelay: 25,           // P 到达 1 后多少秒出现「复核 AUDIT」
  auditSeconds: 14,         // 复核画面持续秒数
  cycle: true,              // 复核结束后是否重新开始一个观察周期（P 归零）
  slowWithProjection: 0.35, // 随 P 增加的放慢比例：速率 = playbackRate × (1 − 此值 × P)

  /* —— 追踪 TRACKING —— */
  probeWidth: 160,          // 分析分辨率（宽）。越大越精细也越慢。改后需刷新
  trackerCount: 16,         // 同时追踪的点数
  searchRadius: 5,          // 每帧搜索半径（探针像素）
  patchRadius: 3,           // 匹配块半径
  lostThreshold: 26,        // 匹配误差超过此值视为「失去追踪」
  minTexture: 6,            // 纹理过弱（如天空）的点会被放弃
  minEigen: 900,            // 取样点角点强度阈值
  seedMotionBias: 0.7,      // 选点时偏向正在运动区域的程度 0–1
  compensateCamera: true,   // 扣除手持相机的整体抖动
  cameraSearch: 6,          // 相机位移搜索范围（探针像素）
  sensitivity: 1.0,         // 运动分类敏感度（越大越容易被判为“在动”）
  windowSec: 2.5,           // 计算运动特征的时间窗口（秒）
  maxLife: 40,              // 追踪点最长寿命（秒），到期重新取样；0 = 不限

  /* —— 残影 AFTERIMAGE —— */
  echoResolution: 360,      // 时间残影缓冲宽度
  echoAccum: 0.06,          // 每帧写入残影的比例（越小残影越长）
  echoOpacity: 0.3,         // 残影层不透明度
  echoBlend: 'source-over', // 残影混合：source-over / lighten / difference / screen / multiply
  trailLength: 150,         // 轨迹保留帧数
  trailOpacity: 0.9,
  trailWidth: 1,            // 轨迹线宽
  tickEvery: 15,            // 轨迹上每隔多少帧打一个时间刻度点
  heatDecay: 0.92,          // 运动热图衰减（越接近 1 残留越久）
  heatGain: 4,
  heatOpacity: 0.2,
  motionThreshold: 8,       // 低于此亮度差视为噪声

  /* —— 实验影像 EXPERIMENTAL IMAGE（X 键整体开关） —— */
  fxEnabled: true,
  fxFollowP: true,          // true：各效果随 P 逐步加强；false：直接使用下面的强度
  fxStrobe: 0.5,            // 时序摄影式多重曝光强度
  strobeCount: 4,           // 叠加的过去帧数量
  strobeStep: 7,            // 每张相隔多少帧
  strobeBlend: 'lighten',   // lighten / screen / darken / difference
  fxDisplace: 0.7,          // 时间位移（条带来自不同时刻）强度
  displaceFrames: 44,       // 最底部条带延迟的帧数（不超过 timeBuffer）
  displaceBands: 64,        // 条带数量
  fxDifference: 0.5,        // 差分幽灵强度（P 接近 1 时出现）
  diffDelay: 6,             // 差分比较的帧距
  holdRate: 0.12,           // 定格频率（次/秒，P ≥ 0.2 后出现）
  subjectClarity: 1.0,      // 主体植物清晰度：植物所在区域印回清晰画面（1 = 完全清晰）
  subjectLow: 0.3,          // 植物遮罩阈值（覆盖率低于此 → 背景，效果可见）
  subjectHigh: 0.65,        // 覆盖率高于此 → 完全清晰
  clarity: 0.25,            // 全画面清晰度（整体印回清晰帧的比例）
  fxGrain: 0.22,            // 胶片颗粒
  fxVignette: 0.55,         // 暗角
  fxFlicker: 0.06,          // 亮度闪烁
  timeBuffer: 48,           // 保留的过去帧数量（内存占用随之增加），改后需刷新

  /* —— 影像 IMAGE —— */
  gradePalette: 'film',     // 统一色调：film（柔和胶片彩色，默认）/ archive（石墨/纸）/ cyanotype（蓝晒）/ silver（银盐黑白）/ sepia / nocturne
  gradeColor: 0.5,          // 保留原色的比例（0 = 黑白 / 单色调，1 = 完整原色）
  colorReturn: true,        // P 增大时原色逐渐回来
  autoLevels: true,         // 自动曝光归一：让不同视频落在同一色调范围
  levelsSpeed: 0.05,        // 自动曝光的适应速度
  contrast: 1.15,           // S 曲线强度
  brightness: 0.95,         // 中间调（<1 更暗，>1 更亮）
  gradeMode: 'fast',        // 'fast'：显卡滤镜（流畅）；'palette'：逐像素调色（旧方式，更精确但很慢）
  gradeMidtone: 0.48,       // 统一的平均亮度（快速模式）
  gradeTint: 0.1,           // 胶片暖色程度（快速模式）
  gradeResolution: 720,     // 调色分辨率（宽），改后需刷新
  videoOpacity: 1.0,
  playbackRate: 1.0,
  stabilize: true,          // 显示时抵消相机抖动
  stabilizeDecay: 0.94,

  /* —— 标注 ANNOTATION —— */
  labelCount: 6,            // 显示完整标注的追踪点数量（其余只显示编号）
  logInterval: 2.6,         // 档案日志写入间隔（秒）
  metaRate: 0.22,           // 阶段 Ⅲ 之后出现「记录员注 / 问」的概率
  typeSpeed: 38,            // 日志打字速度（字/秒）
  revealSource: true,       // P 接近 1 时在标注下显示「来源：观察者」
  randomBasis: false,       // true = 情绪标注随机分配（与运动无关）；按 R 切换

  /* —— 样本 SPECIMEN —— */
  specimenSeconds: 40,      // 每个样本观察多少秒后自动切换到下一个；0 = 不自动切换
  pixelDensity: 0,          // 0 = 自动（最高 2）

  /* —— 图层（1–6 键切换） —— */
  layers: { video: true, echo: true, heat: true, trails: true, labels: true, grid: true },
  showPanel: false,         // 右侧完整档案面板（I 键）；关闭时信息分布在画面两侧
};

/* ---------- 参数面板定义（G 键） ---------- */
window.CONFIG_SCHEMA = [
  { group: 'SEQUENCE' },
  { key: 'autoSequence', label: 'Auto sequence (Z)', type: 'bool' },
  { key: 'sound', label: 'Original sound', type: 'bool' },
  { key: 'soundVolume', label: 'Sound volume', min: 0, max: 1, step: 0.01 },
  { key: 'indexSeconds', label: 'Index duration (s)', min: 3, max: 120, step: 1 },
  { key: 'indexPalette', label: 'Index palette', type: 'select', options: ['archive', 'silver', 'film', 'cyanotype', 'sepia', 'nocturne'] },
  { key: 'indexColor', label: 'Index colour', min: 0, max: 1, step: 0.01 },
  { key: 'specimenSeconds', label: 'Per specimen (s, 0=off)', min: 0, max: 300, step: 5 },

  { group: 'OBSERVER' },
  { key: 'observerCamera', label: 'Observer camera', type: 'bool' },
  { key: 'presenceDrivesProjection', label: 'Presence drives P', type: 'bool' },
  { key: 'presenceThreshold', label: 'Presence threshold', min: 0.01, max: 1, step: 0.01 },
  { key: 'presenceHold', label: 'Presence hold (s)', min: 1, max: 30, step: 1 },
  { key: 'absentDecay', label: 'Absent decay', min: 0.5, max: 10, step: 0.5 },

  { group: 'PROJECTION' },
  { key: 'projectionMode', label: 'Projection mode', type: 'select', options: ['auto', 'manual'] },
  { key: 'projection', label: 'Projection P (manual)', min: 0, max: 1, step: 0.01 },
  { key: 'driftSeconds', label: 'P 0→1 duration (s)', min: 20, max: 900, step: 10 },
  { key: 'gazeGain', label: 'Gaze gain', min: 0, max: 1, step: 0.01 },
  { key: 'slowWithProjection', label: 'Slow-down with P', min: 0, max: 0.8, step: 0.01 },
  { key: 'auditDelay', label: 'Audit delay (s)', min: 3, max: 120, step: 1 },
  { key: 'auditSeconds', label: 'Audit duration (s)', min: 4, max: 60, step: 1 },
  { key: 'cycle', label: 'Restart after audit', type: 'bool' },

  { group: 'TRACKING' },
  { key: 'trackerCount', label: 'Track count', min: 1, max: 40, step: 1 },
  { key: 'searchRadius', label: 'Search radius', min: 1, max: 10, step: 1 },
  { key: 'lostThreshold', label: 'Lost threshold', min: 5, max: 60, step: 1 },
  { key: 'seedMotionBias', label: 'Seed motion bias', min: 0, max: 1, step: 0.05 },
  { key: 'sensitivity', label: 'Classifier sensitivity', min: 0.2, max: 4, step: 0.05 },
  { key: 'windowSec', label: 'Feature window (s)', min: 0.8, max: 8, step: 0.1 },
  { key: 'compensateCamera', label: 'Camera compensation', type: 'bool' },
  { key: 'stabilize', label: 'Display stabilisation', type: 'bool' },

  { group: 'AFTERIMAGE' },
  { key: 'echoAccum', label: 'Afterimage accumulation', min: 0.005, max: 0.5, step: 0.005 },
  { key: 'echoOpacity', label: 'Afterimage opacity', min: 0, max: 1, step: 0.01 },
  { key: 'echoBlend', label: 'Afterimage blend', type: 'select', options: ['source-over', 'lighten', 'difference', 'screen', 'multiply'] },
  { key: 'trailLength', label: 'Trail length (frames)', min: 10, max: 600, step: 10 },
  { key: 'trailOpacity', label: 'Trail opacity', min: 0, max: 1, step: 0.01 },
  { key: 'trailWidth', label: 'Trail width', min: 0.5, max: 5, step: 0.1 },
  { key: 'heatDecay', label: 'Heat decay', min: 0.5, max: 0.995, step: 0.005 },
  { key: 'heatGain', label: 'Heat gain', min: 1, max: 40, step: 0.5 },
  { key: 'heatOpacity', label: 'Heat opacity', min: 0, max: 1, step: 0.01 },
  { key: 'motionThreshold', label: 'Noise threshold', min: 0, max: 30, step: 0.5 },

  { group: 'EXPERIMENTAL IMAGE' },
  { key: 'fxEnabled', label: 'Experimental image (X)', type: 'bool' },
  { key: 'fxFollowP', label: 'Effects follow P', type: 'bool' },
  { key: 'fxStrobe', label: 'Multiple exposure', min: 0, max: 1.5, step: 0.01 },
  { key: 'strobeCount', label: 'Exposure count', min: 1, max: 8, step: 1 },
  { key: 'strobeStep', label: 'Exposure spacing (fr)', min: 1, max: 9, step: 1 },
  { key: 'strobeBlend', label: 'Exposure blend', type: 'select', options: ['lighten', 'screen', 'darken', 'difference', 'multiply'] },
  { key: 'fxDisplace', label: 'Time displacement', min: 0, max: 1, step: 0.01 },
  { key: 'displaceFrames', label: 'Displacement depth (fr)', min: 2, max: 47, step: 1 },
  { key: 'displaceBands', label: 'Displacement bands', min: 4, max: 200, step: 1 },
  { key: 'fxDifference', label: 'Difference ghost', min: 0, max: 1, step: 0.01 },
  { key: 'diffDelay', label: 'Difference delay (fr)', min: 1, max: 47, step: 1 },
  { key: 'holdRate', label: 'Freeze-frame rate', min: 0, max: 1, step: 0.01 },
  { key: 'subjectClarity', label: 'Plant subject clarity', min: 0, max: 1, step: 0.01 },
  { key: 'subjectLow', label: 'Subject mask low', min: 0, max: 1, step: 0.01 },
  { key: 'subjectHigh', label: 'Subject mask high', min: 0, max: 1, step: 0.01 },
  { key: 'clarity', label: 'Whole-frame clarity', min: 0, max: 1, step: 0.01 },
  { key: 'fxGrain', label: 'Grain', min: 0, max: 0.6, step: 0.01 },
  { key: 'fxVignette', label: 'Vignette', min: 0, max: 1, step: 0.01 },
  { key: 'fxFlicker', label: 'Flicker', min: 0, max: 0.3, step: 0.005 },

  { group: 'IMAGE' },
  { key: 'gradePalette', label: 'Grade palette', type: 'select', options: ['film', 'archive', 'cyanotype', 'silver', 'sepia', 'nocturne'] },
  { key: 'gradeColor', label: 'Original colour', min: 0, max: 1, step: 0.01 },
  { key: 'autoLevels', label: 'Auto exposure match', type: 'bool' },
  { key: 'colorReturn', label: 'Colour returns with P', type: 'bool' },
  { key: 'contrast', label: 'Contrast', min: 0.5, max: 2, step: 0.01 },
  { key: 'brightness', label: 'Brightness', min: 0.3, max: 1.5, step: 0.01 },
  { key: 'videoOpacity', label: 'Source image opacity', min: 0, max: 1, step: 0.01 },
  { key: 'playbackRate', label: 'Playback rate', min: 0.1, max: 2, step: 0.05 },

  { group: 'ANNOTATION' },
  { key: 'labelCount', label: 'Full labels', min: 0, max: 40, step: 1 },
  { key: 'logInterval', label: 'Log interval (s)', min: 0.5, max: 10, step: 0.1 },
  { key: 'metaRate', label: "Recorder's note rate", min: 0, max: 1, step: 0.01 },
  { key: 'revealSource', label: 'Show SOURCE: OBSERVER', type: 'bool' },
  { key: 'randomBasis', label: 'Random affect basis (R)', type: 'bool' },

  { group: 'LAYERS' },
  { key: 'layers.video', label: '1 Source image', type: 'bool' },
  { key: 'layers.echo', label: '2 Time afterimage', type: 'bool' },
  { key: 'layers.heat', label: '3 Motion heat', type: 'bool' },
  { key: 'layers.trails', label: '4 Trajectories', type: 'bool' },
  { key: 'layers.labels', label: '5 Annotations', type: 'bool' },
  { key: 'layers.grid', label: '6 Grid', type: 'bool' },
  { key: 'showPanel', label: 'Record panel (I)', type: 'bool' },
];
