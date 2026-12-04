"""Time each stage on this machine: python scripts/benchmark_speed.py <a face photo>"""
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from facefinder import engine as E  # noqa: E402


def ms(function, repeat=50):
    function()  # warm up
    start = time.perf_counter()
    for _ in range(repeat):
        function()
    return (time.perf_counter() - start) * 1000 / repeat


eng = E.FaceEngine()
image = E.decode_image(Path(sys.argv[1]).read_bytes())
face = eng.detect(image)[0]
print(f"detect {image.shape[1]}x{image.shape[0]}: {ms(lambda: eng.detect(image)):.1f} ms")
print(f"embed one face (int8): {ms(lambda: eng.embed(image, face)):.1f} ms")
fp32 = Path("data/face_recognition_sface_2021dec.onnx")
if fp32.exists():
    other = E.FaceEngine(fp32)
    print(f"embed one face (fp32): {ms(lambda: other.embed(image, face)):.1f} ms")
