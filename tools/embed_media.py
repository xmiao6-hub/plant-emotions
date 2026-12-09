"""
把 videos/*.mp4 与 assets/*.png 打包成同名 .js 数据文件。
这样直接双击 index.html（file://）也能读取视频画面，不需要服务器、也不需要选择文件夹。
用法：python3 tools/embed_media.py          （新增或替换视频后运行一次）
"""
import base64, glob, os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
for pat, mime in [('videos/*.mp4', 'video/mp4'), ('assets/*.png', 'image/png'),
                  ('assets/fonts/*.otf', 'font/otf'), ('assets/fonts/*.ttf', 'font/ttf'), ('assets/fonts/*.woff', 'font/woff'), ('assets/fonts/*.woff2', 'font/woff2')]:
    for f in sorted(glob.glob(os.path.join(root, pat))):
        name = os.path.basename(f)
        b64 = base64.b64encode(open(f, 'rb').read()).decode()
        out = os.path.splitext(f)[0] + '.js'
        with open(out, 'w') as o:
            o.write(f"(window.__MEDIA = window.__MEDIA || {{}})['{name}'] = 'data:{mime};base64,{b64}';\n")
        print(f'{name} -> {os.path.basename(out)}  ({os.path.getsize(out) / 1e6:.1f} MB)')
