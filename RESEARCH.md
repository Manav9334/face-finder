# Research

## The problem, restated
One reference photo per person, 50 people, about 10 faces to name, and some faces that
belong to nobody in the folder. So this is **open-set identification**: the system must be
able to say "unknown". With one photo per person there is nothing to train on, so the usual
answer is a pretrained network that turns a face into a vector, plus a similarity threshold.

## Options compared

Only the chosen models were run here. Other rows are from reading, not from measurement.

| Option | For | Against | Verdict |
|---|---|---|---|
| **OpenCV YuNet + SFace** ([OpenCV Zoo](https://github.com/opencv/opencv_zoo)) | Small, CPU only, needs just OpenCV, permissive licences (MIT, Apache-2.0) | Not the strongest recogniser available | **Chosen** |
| [InsightFace](https://github.com/deepinsight/insightface) (SCRFD + ArcFace, `buffalo_s`/`buffalo_l`) | Widely regarded as very accurate | Pretrained models are [non-commercial research only](https://github.com/deepinsight/insightface/blob/master/model_zoo/README.md), so unsuitable for an office product; extra runtime | Rejected, not benchmarked |
| [face_recognition](https://github.com/ageitgey/face_recognition) (dlib) | Very easy API | dlib often has to be compiled on Windows, a risk on someone else's machine; older model | Rejected |
| [DeepFace](https://github.com/serengil/deepface) | Many models behind one API | Heavy dependencies; downloads weights at runtime unless set up in advance | Rejected |
| Train our own classifier | Full control | One photo per person; the demo folder is unseen, so a classifier of fixed names cannot work | Rejected |
| Cloud face APIs | Little code | Forbidden by the brief | Rejected |

## Papers
- Wu, Peng, Yu. [YuNet: A Tiny Millisecond-level Face Detector](https://link.springer.com/10.1007/s11633-023-1423-y), Machine Intelligence Research, 2023.
- Zhong et al. [SFace: Sigmoid-Constrained Hypersphere Loss for Robust Face Recognition](https://arxiv.org/abs/2205.12010).
- [OpenCV face detection and recognition tutorial](https://docs.opencv.org/5.0/tutorials/dnn/dnn_face/dnn_face.html).
- [SFace model card](https://github.com/opencv/opencv_zoo/blob/main/models/face_recognition_sface/README.md): reports LFW accuracy 0.9940 (full) and 0.9932 (int8).

## Data
[Labeled Faces in the Wild](https://ndownloader.figshare.com/files/5976018) (the copy scikit-learn uses). Public news photos of well-known people.
Not included in this repo.

## What we measured

Setup (`scripts/evaluate.py`): 20 random trials; each enrols 50 people with one photo, then
probes their other photos and 100 strangers. Two separate sets of identities (A and B).
"Named" means the top score reached the threshold. One face is matched at a time here, so
the one-name-per-photo rule is not part of these numbers.

Shipped model (SFace int8), set B:

| Threshold | Known: right name | Known: wrong name | Stranger given a name |
|---|---|---|---|
| 0.28 | 99.7% | 0.26% | 47.10% |
| 0.32 | 99.6% | 0.13% | 17.20% |
| **0.36** | 98.9% | 0.00% | 4.75% |
| 0.40 | 98.0% | 0.00% | 0.85% |
| **0.44** | 97.1% | 0.00% | 0.10% |
| 0.48 | 94.3% | 0.00% | 0.00% |

Set A at the same points: 0.36 gave 97.6% / 0.26% / 5.15%; 0.44 gave 94.0% / 0.00% / 0.15%.

**int8 vs full model:** at 0.44 set B gave 97.1% (int8) vs 97.9% (full). int8 is 10 MB
instead of 37 MB. It was *not* faster on the test CPU (6.7 ms vs 5.8 ms per face).

**Mirror-image averaging** (embed the face and its mirror): tried on the full model; gain at
0.44 was only 0.1 to 0.2 points of recall with no fewer false names, for twice the embedding
work. Dropped.

**Face size** (`scripts/face_size.py`, practice group image shrunk): all 10 answers unchanged
down to 33 px face width; 9/10 at 24 px; 8/10 at 18 px.

## Limits of these numbers
- LFW is easier than some office photos (decent light, mostly frontal).
- LFW is not demographically balanced; for example South Asian faces are scarce. Accuracy
  for the people at the demo may differ.
- The practice group image is a grid of separate portraits, not a real group photo, so it
  does not test occlusion, tilted heads or motion blur.
