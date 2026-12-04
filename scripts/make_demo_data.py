"""Build practice data from LFW: a folder of 50 named photos and a group photo of
10 faces (7 from the folder, 3 strangers). Writes the answer key next to them.

    python scripts/make_demo_data.py data/lfw_raw/lfw data/demo
"""
import random
import shutil
import sys
from pathlib import Path

import cv2
import numpy as np

source, target = Path(sys.argv[1]), Path(sys.argv[2])
rng = random.Random(int(sys.argv[3]) if len(sys.argv) > 3 else 7)
folders = sorted(p for p in source.iterdir() if p.is_dir())
several = [f for f in folders if 2 <= len(list(f.glob("*.jpg")))]
people = rng.sample(several, 50)
strangers = rng.sample([f for f in folders if f not in people], 3)

(target / "people").mkdir(parents=True, exist_ok=True)
for person in people:
    first = sorted(person.glob("*.jpg"))[0]
    shutil.copy(first, target / "people" / f"{person.name.replace('_', ' ')}.jpg")

group = [(p, sorted(p.glob("*.jpg"))[1]) for p in rng.sample(people, 7)]
group += [(s, sorted(s.glob("*.jpg"))[0]) for s in strangers]
rng.shuffle(group)
tiles = [cv2.imread(str(path)) for _, path in group]
cv2.imwrite(str(target / "group.jpg"),
            np.vstack([np.hstack(tiles[:5]), np.hstack(tiles[5:])]))

key = [f"row {i // 5 + 1}, place {i % 5 + 1}: "
       f"{p.name.replace('_', ' ') if p in people else 'unknown'}"
       for i, (p, _) in enumerate(group)]
(target / "answers.txt").write_text("\n".join(key) + "\n", encoding="utf-8")
print("\n".join(key))
