"""Serves the contract simulator on this computer only, and opens it in the browser."""
import functools, http.server, pathlib, sys, webbrowser

PORT = 8790


class Page(http.server.SimpleHTTPRequestHandler):
    # Some Windows setups give these files a wrong type, and browsers then refuse them.
    extensions_map = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '': 'application/octet-stream'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    url = f'http://127.0.0.1:{PORT}'
    http.server.ThreadingHTTPServer.allow_reuse_address = False
    try:
        server = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Page, directory=str(pathlib.Path(__file__).parent / 'web')))
    except OSError:
        sys.exit(f'Port {PORT} is already in use. Close the other simulator window, then try again.')
    print(f'Contract simulator: {url}\nKeep this window open while you use it. Close it to stop.', flush=True)
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
