"""Loopback-only temporary review of the generated site. No customer endpoints."""
from functools import partial
from fnmatch import fnmatchcase
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from build import build


def server(out,port=0):
    redirects=[]
    for line in (out/'_redirects').read_text().splitlines():
        if not line.strip() or line.startswith('#'):
            continue
        source,target,code=line.split()
        if code!='301' or not target.startswith('/') or target.startswith('//'):
            raise ValueError(line)
        redirects.append((source,target))

    class Review(SimpleHTTPRequestHandler):
        def log_message(self,*args):
            pass

        def end_headers(self):
            self.send_header('Cache-Control','no-store')
            self.send_header('X-Robots-Tag','noindex, nofollow')
            self.send_header('Referrer-Policy','no-referrer')
            self.send_header('X-Content-Type-Options','nosniff')
            self.send_header('Content-Security-Policy',"default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; connect-src 'none'")
            super().end_headers()

        def send_head(self):
            uri=urlsplit(self.path)
            for source,target in redirects:
                if fnmatchcase(uri.path,source):
                    self.send_response(301)
                    self.send_header('Location',target+('?' + uri.query if uri.query else ''))
                    self.end_headers()
                    return
            return super().send_head()

        def list_directory(self,path):
            self.send_error(404)

        def send_error(self,code,message=None,explain=None):
            if code!=404:
                return super().send_error(code,message,explain)
            data=(out/'404.html').read_bytes()
            self.send_response(404)
            self.send_header('Content-Type','text/html; charset=utf-8')
            self.send_header('Content-Length',str(len(data)))
            self.end_headers()
            if self.command!='HEAD':
                self.wfile.write(data)

    return ThreadingHTTPServer(('127.0.0.1',port),partial(Review,directory=str(out)))


if __name__=='__main__':
    with TemporaryDirectory() as temp:
        out=Path(temp)/'site'
        build(out)
        with server(out,8090) as httpd:
            print('Review at http://127.0.0.1:8090/ · Ctrl+C to close',flush=True)
            try:
                httpd.serve_forever()
            except KeyboardInterrupt:
                pass
