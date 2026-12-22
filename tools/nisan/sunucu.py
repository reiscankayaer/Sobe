"""Nişan görünüşlerini çizen sayfayı açar ve gelen resimleri kaydeder.

Çalıştır: python tools/nisan/sunucu.py  ->  http://localhost:5199  (Pillow gerekir)
"""
import io, os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../client/src/assets/guns')
KNOWN = {n for n in os.listdir(OUT) if os.path.isdir(os.path.join(OUT, n))}

class Handler(SimpleHTTPRequestHandler):
  def __init__(self, *a): super().__init__(*a, directory=HERE)
  def log_message(self, *a): pass
  def end_headers(self):
    self.send_header('Cache-Control', 'no-store'); super().end_headers()
  def do_POST(self):
    name, _, frame = self.path.strip('/').partition('/')
    if name not in KNOWN or frame not in ('', '1', '2'): return self.send_error(404)
    im = Image.open(io.BytesIO(self.rfile.read(int(self.headers['Content-Length'])))).convert('RGBA')
    im.save(os.path.join(OUT, name, f'aim{frame}.webp'), quality=86, alpha_quality=92, method=5)
    self.send_response(204); self.end_headers()

ThreadingHTTPServer(('127.0.0.1', 5199), Handler).serve_forever()
