# Encyclopedia of Plant Emotions · 植物情绪百科全书

*An interactive moving-image work in the browser · 一件在浏览器中运行的互动影像作品*

---

## 1. About the work · 作品主旨

**When we look at a plant and feel something, does the feeling come from the plant, or from us?**

*Encyclopedia of Plant Emotions* presents itself as a rigorous, objective observation system. It films ordinary plants, tracks the movement of their leaves and stems, measures speed, direction and rhythm, and records everything in a scientific-looking log. Nothing in the system knows what a plant feels. It only measures motion.

The longer you watch, the more its language drifts. Measurements become descriptions (*periodic reciprocal sway*), descriptions become comparisons (*as if hesitating*), and comparisons become emotions (*Hesitation?*). The data never changes. Only the words do, and the "confidence" of the system rises with viewing time, not with evidence. A periodic audit asks the question directly: **Source of affect: □ plant □ image processing □ observer.**

The work turns the viewer into part of the experiment:
- **No one watching, no emotion.** When nobody stands in front of the camera, the image drains to grey and the emotion words disappear. Affect exists only while someone is looking.
- **The observer becomes a specimen.** The same tracking and the same emotional vocabulary are applied to the viewer's own movements.
- **Visitors can bring their own plants.** A plant held up to the camera is recognised, people are removed from the image, and the plant is recorded as a new specimen in the encyclopedia.

The plants are never turned into characters. Whatever emotion appears comes from real plant movement, from image processing (afterimages, multiple exposures, slowed time, returning colour), and from the viewer's own reading.

---

**当我们观看植物时，感受到的情绪究竟来自植物，还是来自我们自己？**

《植物情绪百科全书》以一个看似客观、严谨的观察系统出现。它拍摄普通的植物，追踪叶片与枝条的运动，测量速度、方向与节奏，并把一切写进一份科学式的观察日志。系统本身并不知道植物有什么感受，它只是在测量运动。

但观看得越久，它的语言就越偏移：测量变成描述（*periodic reciprocal sway*，周期性往返摆动），描述变成比喻（*as if hesitating*，仿佛在犹豫），比喻最后变成情绪（*Hesitation?*，犹豫？）。数据始终没有变，变的只是语言；系统的「置信度」随观看时间上升，而不是随证据上升。作品会定期进行「复核」，直接把问题抛给观众：**情绪来源：□ 植物 □ 影像处理 □ 观察者**。

观众本身也成为实验的一部分：
- **没有人看，就没有情绪。** 屏幕前没人时，画面褪成灰色，情绪词消失；情绪只在有人观看时存在。
- **观察者也是样本。** 系统用追踪植物的同一套方法、同一套情绪词汇，去描述观众自己的动作。
- **观众可以带来自己的植物。** 把植物举到摄像头前，系统识别植物、去掉画面里的人，把植物录下来，成为百科全书里新的样本。

植物从不被做成卡通角色。出现的情绪，只来自植物真实的运动、影像处理（残影、多重曝光、放慢的时间、慢慢回来的颜色），以及观众自己的理解。

---

## 2. Getting started · 开始使用

**Open · 打开**
1. Unzip `plant-emotions.zip`. If an older version exists, delete or rename it first.
   解压 `plant-emotions.zip`。如果有旧版本，请先删除或改名。
2. Double-click **`index.html`**. Chrome is recommended; turn on *Use graphics acceleration* in Chrome's settings.
   双击 **`index.html`**。推荐使用 Chrome，并在 Chrome 设置中开启「使用图形加速」。
3. The title writes itself, then the first specimens load (about 10 s). Click to begin.
   标题书写完成后，前几个样本会载入（约 10 秒），点击画面开始。
4. Allow camera access when the browser asks. The work still runs without it, but the interactions are off.
   浏览器询问时，请允许使用摄像头。不允许也能运行，但互动功能会关闭。

**Internet · 网络**
p5.js and two fonts load from the internet. To run offline, download `p5.min.js` into `lib/` (see `lib/README.txt`). Without internet the interface falls back to Georgia.
p5.js 和两款界面字体需要联网载入。离线运行请把 `p5.min.js` 放进 `lib/`（见 `lib/README.txt`）；没有网络时界面字体会换成 Georgia。

**Alternative: local server · 备选：本地服务器**
For long-running exhibitions you can also start `start.command` (macOS) or `start.bat` (Windows), which opens `http://localhost:8000` with browser caching disabled.
展览长期运行时，也可以双击 `start.command`（macOS）或 `start.bat`（Windows），它会以不缓存的方式打开 `http://localhost:8000`。

---

## 3. How it runs · 作品流程

**Index · 陈列页**
All specimens are shown on one scrolling page in a unified black-and-white tone. On the left, an extracted plant is rendered as a rotating 3D model built from a single photo, with depth calculated from the camera movement in the original video.
所有样本陈列在一个可上下滚动的页面上，统一为黑白色调。左侧是一株去掉背景的植物，由单张照片建成可旋转的 3D 模型，深度由原视频里的镜头移动推算而来。

**Specimen · 单个样本**
After a few seconds the next specimen opens automatically, with its original colour and sound. Each specimen plays for 40 s, then the next opens; after the last, the work returns to the index and repeats. The video sits in the centre; tracking points stay on the plant, and labels sit in the margins, linked by fine dashed lines.
几秒后自动打开下一个样本，恢复原本的颜色与声音。每个样本播放 40 秒后切换到下一个，最后一个结束后回到陈列页，循环往复。视频位于画面中央，追踪点停留在植物上，标注排在两侧，用细虚线与追踪点相连。

**The four phases · 四个阶段**

| Phase 阶段 | Language 语言 |
|---|---|
| MEASURE 测量 | speed, direction, amplitude · 速度、方向、幅度 |
| DESCRIBE 描述 | *periodic reciprocal sway* · 运动的物理描述 |
| INTERPRET 解读 | *as if hesitating* · 拟人化的比喻 |
| PROJECT 投射 | *Hesitation?* · 情绪词，最后出现 *SOURCE: OBSERVER* |

The projection value **P** rises only while someone is watching, and falls when no one is there. When P reaches its maximum, an **AUDIT** compares the motion data across phases and asks where the emotion came from.
投射系数 **P** 只在有人观看时上升，没人时回落。P 达到最高后会出现「复核」**AUDIT**，比较各阶段的运动数据，并询问情绪从何而来。

---

## 4. Interactions · 互动

**Being watched · 被观看**
The camera only checks whether someone is in front of the screen; it does not identify anyone. Within about 3 s of a viewer leaving, the image turns grey and shows *Unobserved · no affect recorded*; when someone returns, colour and emotion come back within a second.
摄像头只判断屏幕前有没有人，不识别身份。观众离开约 3 秒后，画面变灰并显示 *Unobserved · no affect recorded*；有人回来，一秒内恢复颜色和情绪。

**Specimen · Observer · 观察者样本**
In the specimen view, the panel at bottom left shows the viewer in colour, tracks their movement and labels it with the same vocabulary (*Fear? as if shivering*).
在单个样本页，左下角的面板以彩色显示观众，追踪观众的动作，并用同样的词汇给观众贴上标签（*Fear? as if shivering*）。

**Let your plant be observed · 让你的植物被观察**
1. Click **Let your plant be observed** (or press `V`).
   点击上方的 **Let your plant be observed**（或按 `V`）。
2. Hold a plant up to the camera: a real plant, or a video of one on a phone. Plant areas are tinted blue; people are shown as excluded.
   把植物举到摄像头前：真实的植物，或手机里的植物视频都可以。画面中植物显示为蓝色，人会被标示为排除。
3. Once the plant is stable for 1.5 s, only the plant is analysed; faces, hands and bodies are removed. About 20 s of the plant is recorded.
   植物稳定 1.5 秒后开始，只分析植物，脸、手和身体都会被去掉；同时录下约 20 秒的植物画面。
4. The recording joins the index as a new specimen (for example *visitor plant 1 · 17:21*) and plays automatically.
   录像作为新样本加入陈列页（例如 *visitor plant 1 · 17:21*），并自动播放。

Recordings exist only in the browser's memory. Nothing is saved to the computer or uploaded, and recordings disappear when the page is refreshed.
录像只存在浏览器内存中，不会保存到电脑、也不会上传，刷新页面后消失。

---

## 5. Controls · 操作

**Mouse · 鼠标**

| Action 操作 | Effect 作用 |
|---|---|
| Click a video on the index · 点击陈列页的视频 | Open it · 打开该样本 |
| Scroll · 滚动 | Browse the index · 浏览陈列页 |
| Drag the 3D plant · 拖动 3D 植物 | Rotate it 360° · 360° 旋转 |
| Hover over a tracking point · 鼠标停在追踪点上 | "Gaze": its label drifts toward emotion faster · 「注视」，标注更快变成情绪 |
| Click inside the video · 在视频内单击 | Add a tracking point · 添加追踪点 |
| Double-click · 双击 | Back to the index · 回到陈列页 |
| Top links · 顶部链接 | Index · Let your plant be observed · Previous · Next · Pause · Sound · Auto |

**Keyboard · 键盘**

| Key 键 | Function 功能 |
|---|---|
| `Space` | Pause / resume · 暂停 / 继续 |
| `←` `→` / `N` | Previous / next specimen · 上一个 / 下一个样本 |
| `B` / `Esc` | Back to the index · 回到陈列页 |
| `Enter` | Open the specimen under the mouse (index) · 打开鼠标所指的样本 |
| `Z` | Auto sequence on / off · 自动播放开 / 关 |
| `V` | Let your plant be observed |
| `O` | Camera on / off · 摄像头开 / 关 |
| `[` `]` | Lower / raise P manually · 手动降低 / 提高 P |
| `M` | Automatic / manual projection · 自动 / 手动投射 |
| `R` | Emotion labels: from motion ↔ random · 情绪标注：依据运动 ↔ 随机分配 |
| `A` | Run the audit now · 立即复核 |
| `X` | Experimental image effects on / off · 实验影像效果开 / 关 |
| `C` | Clear afterimages · 清除残影 |
| `G` | Parameter panel · 参数面板 |
| `I` | Full record panel · 完整记录面板 |
| `H` | Hide all interface (pure image) · 隐藏界面（纯影像） |
| `S` | Save a still (PNG) · 保存截图 |
| `L` | Export the observation log (TXT) · 导出观察日志 |
| `F` | Full screen · 全屏 |

---

## 6. Settings · 参数设置

Press **`G`** for a live parameter panel; **Export parameters** saves the current values as JSON. To make changes permanent, edit **`config.js`** (comments explain each value).
按 **`G`** 打开实时参数面板，**Export parameters** 可导出当前数值。要长期保存，请修改 **`config.js`**（每个参数都有中文注释）。

| Setting 参数 | Meaning 含义 | Default 默认 |
|---|---|---|
| `driftSeconds` | Viewing time for P to go from 0 to 1 · P 从 0 到 1 所需的观看时间 | 180 s（展览建议 300–600） |
| `specimenSeconds` | Time per specimen · 每个样本的播放时间 | 40 s |
| `indexSeconds` | Time on the index page · 陈列页停留时间 | 12 s |
| `sound` / `soundVolume` | Original sound in the specimen view · 单个样本页的原声 | on · 0.9 |
| `gradeColor` | How much original colour is kept · 保留的原色比例 | 0.5 |
| `presenceThreshold` / `presenceHold` | Sensitivity for "someone is watching" · 「有人在看」的灵敏度 | 0.15 · 3 s |
| `plantGreenness` | How green something must be to count as a plant (lower for yellow/red leaves) · 识别为植物所需的绿色程度（叶子偏黄偏红时调低） | 0.03 |
| `visitorRecordSeconds` | Length of a visitor recording · 游客植物录像时长 | 20 s |
| `letterSeconds` | Speed of the opening title · 开场标题的书写速度 | 0.11 |
| `depthScale` | Depth of the 3D plant · 3D 植物的深度 | 0.42 |

**Rewriting the language · 改写语言**
All on-screen wording (motion descriptions, "as if" phrases, emotion words, recorder's notes and questions) lives in **`js/lexicon.js`** and can be rewritten freely.
画面上所有的文字（运动描述、拟人比喻、情绪词、记录员注和提问）都在 **`js/lexicon.js`** 中，可以自由改写。

---

## 7. Adding your own videos · 加入自己的视频

1. Convert iPhone videos (HEVC `.MOV`) to H.264 MP4 and package them (requires ffmpeg):
   把 iPhone 视频（HEVC 格式的 `.MOV`）转成 H.264 MP4 并打包（需要安装 ffmpeg）：
   ```bash
   bash tools/convert.sh /path/to/your/videos 18
   ```
   `18` is the starting number · `18` 是起始编号。Windows: `tools\convert.bat`
2. Paste the printed lines into `window.SPECIMENS` in `config.js`; the order there is the order on the index.
   把脚本打印出的几行粘贴到 `config.js` 的 `window.SPECIMENS` 中；这里的顺序就是陈列页的顺序。
3. If you replace an MP4 by hand, run `python3 tools/embed_media.py` once.
   如果手动替换了 MP4，请运行一次 `python3 tools/embed_media.py`。

For a quick test you can also drag a video file into the browser window (temporary, gone after refresh).
临时测试也可以直接把视频拖进浏览器窗口（刷新后消失）。

---

## 8. Privacy · 隐私

- Camera images are processed only on this computer, in the browser. Nothing is uploaded.
  摄像头画面只在这台电脑的浏览器中处理，不会上传。
- No one is identified. The system only checks for presence and movement.
  系统不识别任何人，只判断有没有人和动作。
- Visitor plant recordings stay in memory and disappear on refresh. People are removed from them.
  游客植物录像只存在内存中，刷新即消失，且画面中的人已被去掉。
- For exhibitions, a wall label noting *"This work uses a camera. Nothing is recorded or stored."* is recommended.
  展出时建议在作品旁注明：「本作品使用摄像头，不录制、不保存任何画面。」

---

## 9. Files · 文件结构

```
index.html            page · 网页入口
config.js             specimens and all settings · 样本清单与全部参数
js/sketch.js          main program · 主程序
js/vision.js          motion tracking and analysis · 运动追踪与分析
js/lexicon.js         all on-screen language · 画面上的全部文字
js/plant3d.js         3D plant model · 3D 植物模型
js/gui.js             parameter panel · 参数面板
videos/               specimen videos (.js = packaged for double-click opening) · 样本视频
assets/               extracted plant, depth map, title font · 提取的植物、深度图、标题字体
tools/                video conversion, packaging, plant extraction · 视频转换、打包、植物提取
start.command / .bat  local server (optional) · 本地服务器（可选）
```

---

## 10. Credits · 说明

- Built with [p5.js](https://p5js.org) and WebGL; no other libraries.
  使用 p5.js 与 WebGL 制作，未使用其他程序库。
- Title typeface: **Medieval Curl** (commercial font, supplied by the artist). Check the licence before distributing the work publicly.
  标题字体：**Medieval Curl**（商业字体，由作者提供）。公开发布或分发前，请确认字体授权范围。
- Interface typeface: EB Garamond (Google Fonts).
  界面字体：EB Garamond（Google Fonts）。
- All plant videos were filmed by the artist.
  所有植物视频均由作者拍摄。
