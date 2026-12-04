# Static server for the scratchpad plus POST /save?out=NAME&i=N (body: PNG data URL) -> frames/NAME/0000N.png
import base64, os, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
ROOT = sys.argv[1]
class H(SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(s, *a): pass
    def do_POST(s):
        u = urlparse(s.path); q = parse_qs(u.query)
        out = os.path.basename(q["out"][0]); i = int(q["i"][0])
        data = s.rfile.read(int(s.headers["Content-Length"])).split(b",", 1)[1]
        d = os.path.join(ROOT, "frames", out); os.makedirs(d, exist_ok=True)
        open(os.path.join(d, f"{i:05d}.png"), "wb").write(base64.b64decode(data))
        s.send_response(204); s.end_headers()
ThreadingHTTPServer(("127.0.0.1", 8766), H).serve_forever()
