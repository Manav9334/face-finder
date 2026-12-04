"""Face detection, embedding and matching. Needs only OpenCV and NumPy, CPU only.

Pipeline: photo -> YuNet (find faces) -> align on 5 landmarks ->
SFace (128 numbers per face) -> cosine similarity against the gallery.
"""
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

MODELS = Path(__file__).resolve().parent.parent / "models"
DETECTOR = MODELS / "face_detection_yunet_2023mar.onnx"
RECOGNIZER = MODELS / "face_recognition_sface_2021dec_int8.onnx"

# Cosine similarity cut-offs, chosen with scripts/evaluate.py (see docs/EXPLAINED.md).
MATCH_THRESHOLD = 0.44  # at or above: we name the person
MAYBE_THRESHOLD = 0.36  # between the two: "maybe <name>"; below: unknown

DETECT_SCORE = 0.7      # YuNet confidence needed to count as a face
MAX_SIDE = 1600         # photos are shrunk to this for detection (speed)


@dataclass
class Face:
    box: tuple          # (x, y, width, height) in original photo pixels
    row: np.ndarray     # YuNet output row: box, 5 landmarks, score


def decode_image(data: bytes) -> np.ndarray:
    """Bytes -> BGR image. OpenCV applies the camera's EXIF rotation itself."""
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR) if data else None
    if image is None:
        raise ValueError("This file is not a readable image (use JPG, PNG, BMP or WEBP).")
    return image


class FaceEngine:
    def __init__(self, recognizer_path=RECOGNIZER):
        for path in (DETECTOR, Path(recognizer_path)):
            if not path.exists():
                raise FileNotFoundError(f"Model file missing: {path}")
        self.detector = cv2.FaceDetectorYN.create(str(DETECTOR), "", (320, 320), DETECT_SCORE)
        self.recognizer = cv2.FaceRecognizerSF.create(str(recognizer_path), "")

    def _detect_at(self, image, max_side):
        height, width = image.shape[:2]
        scale = min(1.0, max_side / max(height, width))
        small = image if scale == 1.0 else cv2.resize(
            image, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
        self.detector.setInputSize((small.shape[1], small.shape[0]))
        _, rows = self.detector.detect(small)
        faces = []
        for row in rows if rows is not None else []:
            row = row.copy()
            row[:14] /= scale  # back to original pixel coordinates
            x, y, w, h = row[:4]
            faces.append(Face((float(x), float(y), float(w), float(h)), row))
        return faces

    def detect(self, image):
        """All faces, left to right. Retries smaller for huge close-up portraits."""
        for max_side in (MAX_SIDE, 640, 320):
            faces = self._detect_at(image, max_side)
            if faces:
                return sorted(faces, key=lambda f: f.box[0])
        return []

    def embed(self, image, face) -> np.ndarray:
        """Unit-length 128-d vector for one face."""
        crop = self.recognizer.alignCrop(image, face.row)
        vector = self.recognizer.feature(crop).flatten().copy()
        return vector / np.linalg.norm(vector)

    def embed_portrait(self, image):
        """For a gallery photo: embed the largest face, or None if there is no face."""
        faces = self.detect(image)
        if not faces:
            return None, 0
        largest = max(faces, key=lambda f: f.box[2] * f.box[3])
        return self.embed(image, largest), len(faces)


def match(face_vectors, names, gallery, match_threshold=MATCH_THRESHOLD,
          maybe_threshold=MAYBE_THRESHOLD):
    """Give each face a name. One gallery person can be used only once per photo.

    face_vectors: list of unit vectors. gallery: (N, 128) array matching names.
    Returns one {"name", "status", "score"} per face, in the same order.
    """
    results = [{"name": None, "status": "unknown", "score": 0.0} for _ in face_vectors]
    if not len(face_vectors) or not len(names):
        return results
    scores = np.asarray(face_vectors) @ np.asarray(gallery).T
    for i, result in enumerate(results):
        result["score"] = float(scores[i].max())
    # Strongest pairs first, so the best-looking face claims each name.
    taken_faces, taken_names = set(), set()
    for flat in np.argsort(scores, axis=None)[::-1]:
        i, j = (int(v) for v in np.unravel_index(flat, scores.shape))
        score = float(scores[i, j])
        if score < maybe_threshold:
            break
        if i in taken_faces or j in taken_names:
            continue
        taken_faces.add(i)
        taken_names.add(j)
        results[i] = {"name": names[j], "score": score,
                      "status": "match" if score >= match_threshold else "maybe"}
    return results
