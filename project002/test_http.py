"""Exercise the actual temporary review server without calling external providers."""
from http.client import HTTPConnection
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from review import server
from build import build
from check import require


def test_review():
    with TemporaryDirectory() as temp:
        out=Path(temp)/'site'
        routes=build(out)
        with server(out) as httpd:
            worker=Thread(target=httpd.serve_forever,daemon=True)
            worker.start()
            try:
                def request(path,expected,method='GET'):
                    conn=HTTPConnection(*httpd.server_address,timeout=5)
                    try:
                        conn.request(method,path)
                        response=conn.getresponse()
                        data=response.read()
                        require(response.status==expected,(path,response.status))
                        require('noindex' in response.headers['X-Robots-Tag'],path)
                        require("form-action 'none'" in response.headers['Content-Security-Policy'],path)
                        return response.headers,data
                    finally:
                        conn.close()

                for r in routes:
                    path=r['route']
                    headers,data=request(path,200)
                    require(headers.get_content_type()=='text/html' and
                            data==(out/path.lstrip('/')/'index.html').read_bytes(),path)
                for path in (out/'media').iterdir():
                    require(request('/media/'+path.name,200)[1]==path.read_bytes(),path)
                for rule in (out/'_redirects').read_text().splitlines():
                    if not rule.strip() or rule.startswith('#'):continue
                    source,target,status=rule.split()
                    headers,_=request(source.replace('*','test')+'?ref=test',int(status))
                    require(headers['Location']==target+'?ref=test',source)
                for path in ('/pt-br/missing/','/.env','/media/','/reviews/','/project002/build.py'):
                    require('Página não encontrada' in request(path,404)[1].decode(),path)
                for school in ('english','portuguese'):
                    request('/api/'+school,501,'POST')
                print('Local HTTP passed for every route, media file and redirect, bilingual errors and blocked POSTs.')
            finally:
                httpd.shutdown()
                worker.join()


if __name__=='__main__':
    test_review()
