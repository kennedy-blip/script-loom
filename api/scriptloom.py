"""No database, imports of user scripts or Python dependencies on the web path."""
from http.server import BaseHTTPRequestHandler
import json
from urllib.parse import urlparse, parse_qs
from python_script.parity import run
from python_script.share import resolve, MAX_REQUEST


class handler(BaseHTTPRequestHandler):
    def respond(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def endpoint(self):
        url = urlparse(self.path)
        return parse_qs(url.query).get('endpoint', [url.path.split('/')[-1]])[0]

    def do_GET(self):
        if self.endpoint() == 'parity':
            return self.respond(200, run())
        self.respond(404, {'error': 'Unknown endpoint'})

    def do_POST(self):
        if self.endpoint() != 'share':
            return self.respond(404, {'error': 'Unknown endpoint'})
        try:
            size = int(self.headers.get('Content-Length', 0))
            if not 0 < size <= MAX_REQUEST:
                raise ValueError()
            script = resolve(self.rfile.read(size))
        except ValueError:
            return self.respond(400, {'error': 'Invalid ScriptLoom code'})
        self.respond(200, script)
