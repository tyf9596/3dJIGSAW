"""Static dev server for the 3D Jigsaw prototype.

Same as `python -m http.server`, except every response says "do not cache". Without that the
browser keeps serving old copies of the ES modules for a while after a file is edited.

    python serve.py [port]        (default 5210, binds 127.0.0.1)
"""
import functools
import http.server
import os
import re
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript',
        '.mjs': 'text/javascript',
        '.json': 'application/json',
        '.css': 'text/css',
        '.log': 'text/plain',
    }

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_GET(self):
        # The pages carry their own (empty) icon; answer the browser's default probe quietly.
        if self.path.split('?')[0] == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
            return
        super().do_GET()

    def do_POST(self):
        # Dev only: a page may save a still of itself, POST /__capture/<name>.png with the image
        # as the body. It lands in captures/ beside this file and nowhere else.
        match = re.fullmatch(r'/__capture/([\w-]{1,60}\.(?:png|jpg))', self.path.split('?')[0])
        length = int(self.headers.get('Content-Length') or 0)
        if not match or not 0 < length <= 30_000_000:
            self.send_response(400)
            self.end_headers()
            return
        folder = os.path.join(self.directory, 'captures')
        os.makedirs(folder, exist_ok=True)
        with open(os.path.join(folder, match.group(1)), 'wb') as out:
            out.write(self.rfile.read(length))
        self.send_response(204)
        self.end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5210
    root = os.path.dirname(os.path.abspath(__file__))
    handler = functools.partial(Handler, directory=root)
    # Many browsers at once (the stills of several workers) each ask for some forty modules in one
    # burst: with the default backlog of five, connections were refused and props went missing.
    http.server.ThreadingHTTPServer.request_queue_size = 1024
    http.server.ThreadingHTTPServer.daemon_threads = True
    with http.server.ThreadingHTTPServer(('127.0.0.1', port), handler) as httpd:
        print(f'3D Jigsaw dev server: http://127.0.0.1:{port}/', flush=True)
        httpd.serve_forever()
