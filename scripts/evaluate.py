"""Measure accuracy on LFW the way the demo works: 50 people, one photo each,
then probe with other photos of them (known) and of strangers (unknown).

Results are printed for two separate halves of the identities, to check that a
threshold that looks good on one half also holds on the other.

    python scripts/evaluate.py data/lfw_raw/lfw
"""
import random
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from facefinder import engine as E  # noqa: E402

TRIALS = 20


def embed_people(eng, folders, cache):
    for folder in folders:
        vectors = []
        for path in sorted(folder.glob("*.jpg"))[:6]:
            image = E.decode_image(path.read_bytes())
            faces = eng.detect(image)
            if faces:  # LFW pictures are centred: take the face nearest the middle
                centre = np.array(image.shape[1::-1]) / 2
                face = min(faces, key=lambda f: np.linalg.norm(
                    np.array(f.box[:2]) + np.array(f.box[2:]) / 2 - centre))
                vectors.append(eng.embed(image, face))
        if vectors:
            cache[folder.name] = vectors


def trials(cache, seed):
    """Yield (is_known, correct_name, best_score) for random 50-person galleries."""
    rng = random.Random(seed)
    multi = [n for n, v in cache.items() if len(v) >= 2]
    for _ in range(TRIALS):
        gallery_names = rng.sample(multi, 50)
        enrolled = {n: rng.randrange(len(cache[n])) for n in gallery_names}
        gallery = np.array([cache[n][enrolled[n]] for n in gallery_names])
        strangers = rng.sample([n for n in cache if n not in enrolled], 100)
        probes = [(n, v) for n in gallery_names
                  for k, v in enumerate(cache[n]) if k != enrolled[n]]
        probes += [(None, rng.choice(cache[n])) for n in strangers]
        for truth, vector in probes:
            scores = gallery @ vector
            best = int(scores.argmax())
            yield truth is not None, gallery_names[best] == truth, float(scores[best])


def table(records, thresholds):
    known = [(ok, s) for is_known, ok, s in records if is_known]
    unknown = [s for is_known, _, s in records if not is_known]
    print("threshold | known: right name | known: wrong name | stranger given a name")
    for t in thresholds:
        right = sum(ok and s >= t for ok, s in known) / len(known)
        wrong = sum((not ok) and s >= t for ok, s in known) / len(known)
        false = sum(s >= t for s in unknown) / len(unknown)
        print(f"   {t:.2f}   |      {right:6.1%}       |      {wrong:6.2%}       |      {false:6.2%}")


def main():
    root = Path(sys.argv[1])
    folders = sorted(p for p in root.iterdir() if p.is_dir())
    rng = random.Random(0)
    multi = [f for f in folders if len(list(f.glob("*.jpg"))) >= 2]
    single = [f for f in folders if len(list(f.glob("*.jpg"))) == 1]
    rng.shuffle(multi)
    rng.shuffle(single)
    splits = {"tune": multi[:200] + single[:300], "test": multi[200:400] + single[300:600]}

    variants = {"SFace int8 (shipped)": E.RECOGNIZER}
    fp32 = root.parents[1] / "face_recognition_sface_2021dec.onnx"  # optional, in data/
    if fp32.exists():
        variants["SFace fp32"] = fp32
    for label, model in variants.items():
        eng = E.FaceEngine(model)
        for split, people in splits.items():
            cache, start = {}, time.perf_counter()
            embed_people(eng, people, cache)
            images = sum(len(v) for v in cache.values())
            ms = (time.perf_counter() - start) * 1000 / images
            print(f"\n=== {label} | {split} split | {len(cache)} people, "
                  f"{images} photos, {ms:.0f} ms per photo (detect + embed)")
            table(list(trials(cache, seed=1)), [0.28, 0.32, 0.36, 0.40, 0.44, 0.48])


if __name__ == "__main__":
    main()
