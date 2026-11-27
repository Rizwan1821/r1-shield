"""Local R1 Shield asset server and bounded, opt-in grayscale OCR."""
import hmac
import json
import os
import re
import secrets
import shutil
import subprocess
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT=Path(__file__).resolve().parent
LANGS={"eng","tel","hin"}
ASSETS={"index.html":"text/html; charset=utf-8","shield.css":"text/css","engine.js":"text/javascript","strings.js":"text/javascript","app.js":"text/javascript","shield.svg":"image/svg+xml"}
def installed(exe):
    if not exe:return []
    try:
        result=subprocess.run([exe,"--list-langs"],capture_output=True,text=True,timeout=4)
        return sorted(LANGS.intersection(result.stdout.splitlines())) if result.returncode==0 else []
    except (OSError,subprocess.TimeoutExpired):return []
def recognize(exe,lang,width,height,data):
    if lang not in LANGS or not 1<=width<=2400 or not 1<=height<=2400 or width*height>4_000_000 or len(data)!=width*height:
        raise ValueError("Invalid grayscale image.")
    pgm=f"P5\n{width} {height}\n255\n".encode()+data
    env=dict(os.environ,OMP_THREAD_LIMIT="1")
    result=subprocess.run([exe,"stdin","stdout","-l",lang,"--psm","6"],input=pgm,capture_output=True,timeout=12,env=env)
    if result.returncode:raise ValueError("OCR failed.")
    return result.stdout.decode("utf-8",errors="replace").strip()[:12000]
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def setup(self):
        super().setup()
        self.connection.settimeout(8)
    def reply(self,status,data,kind="application/json"):
        if not isinstance(data,bytes):data=json.dumps(data).encode()
        self.send_response(status)
        for k,v in {"Content-Type":kind,"Content-Length":str(len(data)),"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"}.items():
            self.send_header(k,v)
        self.end_headers()
        self.wfile.write(data)
    def permitted(self,private):
        host=f"127.0.0.1:{self.server.server_port}"
        if self.headers.get("Host")!=host or self.headers.get("Origin","http://"+host)!="http://"+host:
            self.reply(403,{"error":"origin"});return False
        if private and not hmac.compare_digest(self.headers.get("Authorization","").encode(),("Bearer "+self.server.token).encode()):
            self.reply(401,{"error":"session"});return False
        return True
    def do_GET(self):
        if not self.permitted(self.path=="/api/languages"):return
        if self.path=="/api/languages":return self.reply(200,self.server.languages)
        name="index.html" if self.path=="/" else self.path[1:]
        if name not in ASSETS:return self.reply(404,{"error":"path"})
        self.reply(200,(ROOT/"web"/name).read_bytes(),ASSETS[name])
    def do_POST(self):
        if not self.permitted(True):return
        if self.path!="/api/ocr":return self.reply(404,{"error":"path"})
        try:
            def number(header,limit):
                v=self.headers.get_all(header,[])
                if len(v)!=1 or not re.fullmatch(r"[0-9]{1,8}",v[0]) or not 0<int(v[0])<=limit:raise ValueError
                return int(v[0])
            if self.headers.get("Transfer-Encoding") or self.headers.get("Content-Type")!="application/octet-stream":raise ValueError
            w,h=number("X-Width",2400),number("X-Height",2400)
            if w*h!=number("Content-Length",4000000):raise ValueError
            lang=self.headers.get("X-Language")
            if lang not in self.server.languages:return self.reply(422,{"error":"language"})
            self.reply(200,{"text":recognize(self.server.exe,lang,w,h,self.rfile.read(w*h))})
        except (OSError,ValueError,subprocess.TimeoutExpired):
            self.reply(400,{"error":"image"})
def serve(port=8783):
    http=HTTPServer(("127.0.0.1",port),Handler)
    http.token=secrets.token_urlsafe(32)
    http.exe=shutil.which("tesseract")
    http.languages=installed(http.exe)
    return http
if __name__=="__main__":
    with serve(int(os.environ.get("R1_SHIELD_PORT","8783"))) as app:
        print(f"Open http://127.0.0.1:{app.server_port}/#{app.token}",flush=True)
        try:app.serve_forever()
        except KeyboardInterrupt:pass
