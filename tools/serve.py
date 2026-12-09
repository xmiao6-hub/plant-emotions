"""本地服务器（禁用浏览器缓存，修改代码或换新版本后刷新即可看到最新效果）
用法：python3 tools/serve.py   然后打开 http://localhost:8000"""
import http.server, socketserver, os, sys, webbrowser, threading
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('', PORT), H) as httpd:
    url = f'http://localhost:{PORT}'
    print(f'ENCYCLOPEDIA OF PLANT EMOTIONS  →  {url}   (Ctrl+C 停止)')
    threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    httpd.serve_forever()
