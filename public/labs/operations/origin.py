from http.server import BaseHTTPRequestHandler, HTTPServer

class Origin(BaseHTTPRequestHandler):
    def do_GET(self):
        authenticated = self.path.startswith("/account") or bool(self.headers.get("Authorization"))
        body = (self.headers.get("Authorization", "account") if authenticated else "public").encode()
        self.send_response(200)
        self.send_header("Cache-Control", "private, no-store" if authenticated else "public, max-age=60")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

HTTPServer(("0.0.0.0", 8080), Origin).serve_forever()
