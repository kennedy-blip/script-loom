"""No database, imports of user scripts or Python dependencies on the web path."""
from http.server import BaseHTTPRequestHandler
import base64
import json
import zlib
from urllib.parse import urlparse, parse_qs
from python_script.parity import run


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
            if size < 1 or size > 4_000_000:
                raise ValueError()
            code = json.loads(self.rfile.read(size))['code']
            if not isinstance(code, str) or not code.startswith('SCRIPT-LOOM://v1:'):
                raise ValueError()
            encoded = code.split(':')[-1]
            raw = base64.urlsafe_b64decode(encoded + '=' * (-len(encoded) % 4))
            dec = zlib.decompressobj()
            data = dec.decompress(raw, 16_000_000)
            if not dec.eof:
                raise ValueError()
            script = json.loads(data)
            if not isinstance(script['raw'], str):
                raise ValueError()
        except (ValueError, TypeError, zlib.error, KeyError, RecursionError):
            return self.respond(400, {'error': 'Invalid ScriptLoom code'})
        self.respond(200, script)
