#!/usr/bin/env bash
# 把 iPhone 的 .MOV（HEVC）批量转换为浏览器可播放的 H.264 MP4，并输出 config.js 的样本清单。
# 用法：bash tools/convert.sh <原始视频文件夹> [起始编号]
# 依赖：ffmpeg（macOS: brew install ffmpeg；Windows: https://ffmpeg.org 下载并加入 PATH）
set -e
SRC="${1:-.}"; N="${2:-1}"
DIR="$(cd "$(dirname "$0")/.." && pwd)/videos"
mkdir -p "$DIR"
echo "// —— 复制下面几行到 config.js 的 window.SPECIMENS 数组中 ——"
shopt -s nullglob nocaseglob
for f in "$SRC"/*.mov "$SRC"/*.mp4 "$SRC"/*.m4v; do
  out=$(printf "specimen_%02d.mp4" "$N")
  ffmpeg -v error -y -i "$f" -an -vf "scale='if(gt(iw,ih),1280,720)':-2,fps=30" \
    -c:v libx264 -preset veryfast -crf 24 -pix_fmt yuv420p -movflags +faststart "$DIR/$out"
  printf "  { file: 'videos/%s', id: 'PL-%03d', name: '%s', note: '' },\n" "$out" "$N" "$(basename "$f")"
  N=$((N+1))
done
# 打包为 .js 数据文件（直接双击 index.html 时需要）
python3 "$(dirname "$0")/embed_media.py"
