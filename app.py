"""Local web app. Run `python app.py`, then use the page that opens.

Uses only Python's built-in web server. It listens on 127.0.0.1 only, so photos
never leave this computer. The gallery is kept in memory and gone on exit.
"""
import argparse
import json
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import numpy as np

from facefinder import engine

STATIC = Path(__file__).resolve().parent / "facefinder" / "static"
PAGES = {"/": ("index.html", "text/html; charset=utf-8"),
         "/app.js": ("app.js", "text/javascript; charset=utf-8"),
         "/style.css": ("style.css", "text/css; charset=utf-8")}
MAX_UPLOAD = 40 * 1024 * 1024  # bytes per photo


class Gallery:
    """The people from the chosen folder: names and their face vectors."""

    def __init__(self, face_engine):
        self.engine = face_engine
        self.lock = threading.Lock()  # OpenCV models are not thread safe
        self.people = {}

    def reset(self):
        with self.lock:
            self.people = {}

    def add(self, filename, data):
        name = " ".join(Path(filename).stem.replace("_", " ").split())
        if not name:
            raise ValueError("The file has no name to use for the person.")
        image = engine.decode_image(data)
        with self.lock:
            vector, found = self.engine.embed_portrait(image)
            if vector is None:
                raise ValueError("No face found in this photo.")
            if name in self.people:
                raise ValueError(f"A photo named '{name}' was already added.")
            self.people[name] = vector
        warning = f"{found} faces in photo, used the largest." if found > 1 else None
        return {"name": name, "warning": warning, "count": len(self.people)}

    def identify(self, data):
        image = engine.decode_image(data)
        with self.lock:
            if not self.people:
                raise ValueError("Open a folder of people first.")
            faces = self.engine.detect(image)
            vectors = [self.engine.embed(image, face) for face in faces]
            names = list(self.people)
            gallery = np.array([self.people[n] for n in names])
        results = engine.match(vectors, names, gallery)
        for face, result in zip(faces, results):
            result["box"] = [round(v) for v in face.box]
        return {"width": image.shape[1], "height": image.shape[0], "faces": results}


class Handler(BaseHTTPRequestHandler):
    gallery: Gallery

    def log_message(self, *args):  # keep the terminal quiet; names are private
        pass

    def send(self, status, body, content_type="application/json"):
        if not isinstance(body, bytes):
            body = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; img-src 'self' blob: data:")
        self.end_headers()
        self.wfile.write(body)

    def local_only(self):
        """Refuse requests made through another host name (DNS rebinding)."""
        host = self.headers.get("Host", "").rsplit(":", 1)[0]
        if host in ("127.0.0.1", "localhost"):
            return True
        self.send(403, {"error": "Local access only."})
        return False

    def do_GET(self):
        if not self.local_only():
            return
        page = PAGES.get(urlsplit(self.path).path)
        if not page:
            return self.send(404, {"error": "Not found."})
        self.send(200, (STATIC / page[0]).read_bytes(), page[1])

    def do_POST(self):
        if not self.local_only():
            return
        # A custom header cannot be sent cross-site without permission (CSRF guard).
        if self.headers.get("X-FaceFinder") != "1":
            return self.send(403, {"error": "Missing app header."})
        url = urlsplit(self.path)
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 <= length <= MAX_UPLOAD:
                self.close_connection = True
                return self.send(413, {"error": "Photo is larger than 40 MB."})
            data = self.rfile.read(length)
            if url.path == "/api/reset":
                self.gallery.reset()
                return self.send(200, {"count": 0})
            if url.path == "/api/enroll":
                filename = parse_qs(url.query).get("filename", [""])[0]
                return self.send(200, self.gallery.add(filename, data))
            if url.path == "/api/identify":
                return self.send(200, self.gallery.identify(data))
            self.send(404, {"error": "Not found."})
        except ValueError as error:
            self.send(400, {"error": str(error)})
        except Exception as error:  # show the problem on the page, not a dead request
            self.send(500, {"error": f"Could not process this photo: {error}"})


def create_server(port):
    Handler.gallery = Gallery(engine.FaceEngine())
    return ThreadingHTTPServer(("127.0.0.1", port), Handler)


def main():
    parser = argparse.ArgumentParser(description="Who is in the photo? (offline)")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    try:
        server = create_server(args.port)
    except OSError:
        server = create_server(0)  # port busy: take any free one
    address = f"http://127.0.0.1:{server.server_address[1]}"
    print(f"FaceFinder is running at {address}  (Ctrl+C to stop)")
    if not args.no_browser:
        webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
