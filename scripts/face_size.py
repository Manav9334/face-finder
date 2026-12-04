"""How small can a face be? Shrinks the practice group photo and checks the answers.

    python scripts/face_size.py data/demo
"""
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from facefinder import engine as E  # noqa: E402

demo = Path(sys.argv[1])
eng = E.FaceEngine()
names, vectors = [], []
for path in (demo / "people").glob("*.jpg"):
    vector, _ = eng.embed_portrait(E.decode_image(path.read_bytes()))
    names.append(path.stem)
    vectors.append(vector)
gallery = np.array(vectors)


def run(image):
    faces = eng.detect(image)
    results = E.match([eng.embed(image, f) for f in faces], names, gallery)
    return faces, results


group = E.decode_image((demo / "group.jpg").read_bytes())
faces, full = run(group)
truth = sorted(r["name"] or "unknown" for r in full)
print("face width px | faces found | same answer as full size")
for scale in (1.0, 0.6, 0.45, 0.35, 0.25, 0.18):
    small = cv2.resize(group, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    found, results = run(small)
    left = [r["name"] or "unknown" for r in results]
    same = sum(min(left.count(n), truth.count(n)) for n in set(truth))
    width = np.median([f.box[2] for f in found]) if found else 0
    print(f"{width:13.0f} | {len(found):7d}/10  | {same:2d}/10")
