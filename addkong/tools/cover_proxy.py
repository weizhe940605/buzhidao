#!/usr/bin/env python3
# 含羞草封面解密代理: /c?u=<urlencode .aes 地址> -> jpeg
import base64, hashlib, os, re, subprocess, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

KEY = b'46cc793c53dc451b'
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cache')
os.makedirs(CACHE, exist_ok=True)
ALLOW = re.compile(r'^https://[a-z0-9-]+\.5j28b\.com/', re.I)

def decrypt_aes_ecb(data: bytes) -> bytes:
    # 用 openssl 解密, 避免依赖 pycryptodome
    p = subprocess.run(['openssl','enc','-aes-128-ecb','-d','-K',KEY.hex()],
                       input=data, capture_output=True)
    if p.returncode != 0:
        raise ValueError('decrypt failed')
    return p.stdout

def fetch_cover(url: str) -> bytes:
    h = hashlib.sha256(url.encode()).hexdigest()
    path = os.path.join(CACHE, h + '.jpg')
    if os.path.exists(path):
        return open(path,'rb').read()
    req = urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'})
    raw = urllib.request.urlopen(req, timeout=15).read()
    plain = decrypt_aes_ecb(base64.b64decode(raw.strip()))
    text = plain.decode('utf-8', 'ignore').strip()
    if text.startswith('data:image/'):
        img = base64.b64decode(text.split(',',1)[1])
    else:
        img = plain
    if img[:3] != b'\xff\xd8\xff':
        raise ValueError('not jpeg')
    open(path,'wb').write(img)
    return img

class H(BaseHTTPRequestHandler):
    def do_GET(self):
        q = urllib.parse.urlparse(self.path)
        if q.path == '/health':
            body=b'ok'; self.send_response(200); self.send_header('Content-Length',str(len(body))); self.end_headers(); self.wfile.write(body); return
        if q.path != '/c':
            self.send_response(404); self.end_headers(); return
        url = urllib.parse.parse_qs(q.query).get('u',[''])[0]
        if not ALLOW.match(url):
            self.send_response(403); self.end_headers(); return
        try:
            img = fetch_cover(url)
        except Exception:
            self.send_response(502); self.end_headers(); return
        self.send_response(200)
        self.send_header('Content-Type','image/jpeg')
        self.send_header('Content-Length',str(len(img)))
        self.send_header('Cache-Control','public, max-age=604800')
        self.end_headers(); self.wfile.write(img)
    def log_message(self,*a): pass

if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', 18765), H).serve_forever()
