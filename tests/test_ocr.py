import http.client
import json
import shutil
import threading
import unittest
from unittest.mock import patch
import shield

class OCR(unittest.TestCase):
    def setUp(self):
        self.app=shield.serve(0)
        threading.Thread(target=self.app.serve_forever,daemon=True).start()
        self.addCleanup(self.app.server_close)
        self.addCleanup(self.app.shutdown)
    def request(self,method,route,body=None,headers=None):
        c=http.client.HTTPConnection("127.0.0.1",self.app.server_port,timeout=4)
        try:
            c.request(method,route,body,headers or {})
            r=c.getresponse();return r.status,r.read()
        finally:c.close()
    def headers(self,**extra):
        return {"Authorization":"Bearer "+self.app.token,"X-Language":"eng","Content-Type":"application/octet-stream","X-Width":"2","X-Height":"2",**extra}
    def test_static_and_security(self):
        self.assertEqual(self.request("GET","/")[0],200)
        self.assertEqual(self.request("GET","/api/languages")[0],401)
        self.assertEqual(self.request("GET","/../shield.py")[0],404)
        self.assertEqual(self.request("GET","/",headers={"Host":"bad.test"})[0],403)
        self.assertEqual(self.request("POST","/api/ocr",b"1234",self.headers(Origin="https://else.test"))[0],403)
    def test_lengths_and_languages(self):
        self.assertEqual(self.request("POST","/api/ocr",b"123",self.headers())[0],400)
        self.assertEqual(self.request("POST","/api/ocr",b"1234",self.headers(**{"X-Language":"fra"}))[0],422)
        self.assertEqual(self.request("POST","/api/ocr",b"1234",self.headers(**{"X-Width":"50000"}))[0],400)
    def test_ocr_optional(self):
        self.assertEqual(shield.installed(None),[])
        self.app.languages=[]
        self.assertEqual(self.request("POST","/api/ocr",b"1234",self.headers())[0],422)
    def test_worker_timeout_is_recoverable(self):
        self.app.languages=["eng"]
        with patch("shield.recognize",side_effect=shield.subprocess.TimeoutExpired("tesseract",12)):
            self.assertEqual(self.request("POST","/api/ocr",b"1234",self.headers())[0],400)
        self.assertEqual(self.request("GET","/")[0],200)
    def test_raster_header_is_generated_locally(self):
        self.app.languages=["eng"]
        with patch("shield.subprocess.run") as run:
            run.return_value.returncode=0;run.return_value.stdout=b"review first"
            status,body=self.request("POST","/api/ocr",b"1234",self.headers())
            self.assertEqual(status,200);self.assertEqual(json.loads(body)["text"],"review first")
            self.assertEqual(run.call_args.kwargs["input"],b"P5\n2 2\n255\n1234")
            self.assertNotIn("shell",run.call_args.kwargs)
