"""Development HTTP server. Bind only to loopback by default."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
from urllib.parse import urlsplit, parse_qs
from tickets import TicketStore, DomainError

STATIC = Path(__file__).parent / "static"
ASSETS = {"/":("index.html","text/html"),"/app.js":("app.js","text/javascript"),"/style.css":("style.css","text/css")}
def create_server(store, port=8000):
    class Handler(BaseHTTPRequestHandler):
        def send(self, status, data, content_type="application/json"):
            self.send_response(status); self.send_header("Content-Type",content_type+"; charset=utf-8")
            self.send_header("X-Content-Type-Options","nosniff")
            self.send_header("Content-Security-Policy","default-src 'self'; frame-ancestors 'none'")
            raw = data if isinstance(data,bytes) else json.dumps(data).encode()
            self.send_header("Content-Length",str(len(raw))); self.end_headers(); self.wfile.write(raw)
        def read_json(self):
            if self.headers.get("Content-Type","").split(";")[0]!="application/json": raise DomainError("JSON content type required",415)
            try:
                size=int(self.headers.get("Content-Length","0"))
                if not 1 <= size <= 16384: raise DomainError("Invalid request size",413)
                result=json.loads(self.rfile.read(size))
                if not isinstance(result,dict): raise ValueError()
                return result
            except (ValueError,UnicodeDecodeError) as exc:
                if isinstance(exc,DomainError): raise
                raise DomainError("Invalid JSON") from exc
        def handle_request(self, method):
            try:
                parsed=urlsplit(self.path); path=parsed.path
                if method=="GET" and path in ASSETS:
                    file,mime=ASSETS[path]; return self.send(200,(STATIC/file).read_bytes(),mime)
                if path=="/api/summary" and method=="GET": return self.send(200,store.summary())
                if path=="/api/tickets":
                    if method=="GET":
                        query=parse_qs(parsed.query)
                        value=lambda key,default:query.get(key,[default])[0]
                        try: page,limit=int(value("page","1")),int(value("limit","10"))
                        except ValueError: raise DomainError("Invalid pagination")
                        return self.send(200,store.list(value("status",""),value("q",""),page,limit))
                    if method=="POST": return self.send(201,store.create(self.read_json()))
                match=re.fullmatch(r"/api/tickets/(\d+)",path)
                if match:
                    id_=int(match.group(1))
                    if method=="GET": return self.send(200,store.get(id_))
                    if method=="PATCH":
                        data=self.read_json(); return self.send(200,store.transition(id_,data.get("status"),data.get("version")))
                return self.send(404,{"error":"Route not found"})
            except DomainError as exc: self.send(exc.status,{"error":str(exc)})
            except Exception as exc:
                self.log_error("Request failed: %s",exc)
                self.send(500,{"error":"Internal server error"})
        def do_GET(self): self.handle_request("GET")
        def do_POST(self): self.handle_request("POST")
        def do_PATCH(self): self.handle_request("PATCH")
    return ThreadingHTTPServer(("127.0.0.1",port),Handler)

if __name__=="__main__":
    store=TicketStore(os.environ.get("DB_PATH","helpdesk.db"))
    port=int(os.environ.get("PORT","8000"))
    server=create_server(store,port)
    print(f"IssueDesk: http://127.0.0.1:{port}")
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()
