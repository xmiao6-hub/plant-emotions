#!/usr/bin/env bash
# macOS：双击运行（首次可能需要 右键 → 打开）。Linux：bash start.command
cd "$(dirname "$0")"
python3 tools/serve.py 8000
