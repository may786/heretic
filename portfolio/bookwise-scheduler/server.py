"""Loopback-only demo HTTP API."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit,parse_qs
import json,os,re
from datetime import datetime,timezone
from booking import BookingStore,BookingError
ROOT=Path(__file__).parent / "static"
ASSETS={"/":("index.html","text/html"),"/app.js":("app.js","text/javascript"),"/style.css":("style.css","text/css")}
def create_server(store,port=8001):
    class Handler(BaseHTTPRequestHandler):
        def respond(self,status,data,ct="application/json"):
            raw=data if isinstance(data,bytes) else json.dumps(data).encode()
            self.send_response(status);self.send_header("Content-Type",ct+"; charset=utf-8")
            self.send_header("Content-Length",str(len(raw)));self.send_header("X-Content-Type-Options","nosniff")
            self.send_header("Content-Security-Policy","default-src 'self'; frame-ancestors 'none'")
            self.end_headers();self.wfile.write(raw)
        def body(self):
            if self.headers.get("Content-Type","").split(";")[0]!="application/json": raise BookingError("JSON content type required",415)
            try:
                size=int(self.headers.get("Content-Length","0"))
                if not 1<=size<=8192: raise BookingError("Invalid request size",413)
                value=json.loads(self.rfile.read(size))
                if not isinstance(value,dict): raise ValueError()
                return value
            except ValueError as exc:
                if isinstance(exc,BookingError): raise
                raise BookingError("Invalid JSON") from exc
        def route(self,method):
            try:
                parsed=urlsplit(self.path);path=parsed.path
                if method=="GET" and path in ASSETS:
                    file,ct=ASSETS[path];return self.respond(200,(ROOT/file).read_bytes(),ct)
                if method=="GET" and path=="/api/rooms": return self.respond(200,store.rooms())
                if path=="/api/bookings":
                    if method=="GET":
                        q=parse_qs(parsed.query)
                        day=q.get("date",[datetime.now(timezone.utc).strftime("%Y-%m-%d")])[0]
                        try: room=int(q["room"][0]) if "room" in q else None
                        except ValueError: raise BookingError("Invalid room ID")
                        return self.respond(200,store.list(day,room))
                    if method=="POST": return self.respond(201,store.create(self.body()))
                match=re.fullmatch(r"/api/bookings/(\d+)/cancel",path)
                if method=="POST" and match:
                    self.body();return self.respond(200,store.cancel(int(match.group(1))))
                return self.respond(404,{"error":"Route not found"})
            except BookingError as e: self.respond(e.status,{"error":str(e)})
            except Exception as e:
                self.log_error("Request error: %s",e);self.respond(500,{"error":"Internal server error"})
        def do_GET(self): self.route("GET")
        def do_POST(self): self.route("POST")
    return ThreadingHTTPServer(("127.0.0.1",port),Handler)
if __name__=="__main__":
    port=int(os.environ.get("PORT","8001"))
    server=create_server(BookingStore(os.environ.get("DB_PATH","bookwise.db")),port)
    print(f"Bookwise: http://127.0.0.1:{port}")
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()
