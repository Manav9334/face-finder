"""Run with: python -m unittest discover tests"""
import json
import sys
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import app  # noqa: E402
from facefinder import engine  # noqa: E402


def unit(*values):
    vector = np.array(values, dtype=float)
    return vector / np.linalg.norm(vector)


class MatchRules(unittest.TestCase):
    gallery = np.array([unit(1, 0, 0), unit(0, 1, 0)])
    names = ["Asha", "Ben"]

    def statuses(self, *vectors):
        return [(r["name"], r["status"]) for r in engine.match(vectors, self.names, self.gallery)]

    def test_three_states(self):
        self.assertEqual(self.statuses(unit(1, 0, 0)), [("Asha", "match")])
        self.assertEqual(self.statuses(unit(0.40, 0, 0.9165)), [("Asha", "maybe")])
        self.assertEqual(self.statuses(unit(0, 0, 1)), [(None, "unknown")])

    def test_one_name_used_once(self):
        self.assertEqual(self.statuses(unit(0.8, 0, 0.6), unit(1, 0, 0)),
                         [(None, "unknown"), ("Asha", "match")])

    def test_empty(self):
        self.assertEqual(engine.match([], self.names, self.gallery), [])


class Server(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = app.create_server(0)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.base = f"http://127.0.0.1:{cls.server.server_address[1]}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def post(self, path, data=b"", headers={"X-FaceFinder": "1"}):
        request = urllib.request.Request(self.base + path, data=data, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(request) as response:
                return response.status, json.load(response)
        except urllib.error.HTTPError as error:
            return error.code, json.load(error)

    def test_page_loads(self):
        with urllib.request.urlopen(self.base + "/") as response:
            self.assertIn(b"Who is in the photo?", response.read())

    def test_bad_input_gets_a_clear_message(self):
        blank = cv2.imencode(".jpg", np.zeros((200, 200, 3), np.uint8))[1].tobytes()
        self.assertEqual(self.post("/api/enroll?filename=A.jpg", b"not an image")[0], 400)
        self.assertEqual(self.post("/api/enroll?filename=A.jpg", blank),
                         (400, {"error": "No face found in this photo."}))
        self.post("/api/reset")
        self.assertEqual(self.post("/api/identify", blank)[0], 400)

    def test_other_sites_are_refused(self):
        self.assertEqual(self.post("/api/reset", headers={})[0], 403)
        self.assertEqual(self.post("/api/reset", headers={"X-FaceFinder": "1", "Host": "evil.test"})[0], 403)


if __name__ == "__main__":
    unittest.main()
