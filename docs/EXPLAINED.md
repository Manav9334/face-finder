# FaceFinder explained in simple words

Read this before the interview.

## The idea
A neural network turns a face into a list of 128 numbers (an **embedding**). Two photos of the
same person give similar lists; different people give different lists. So no training is needed
for a new office: we compute one list per folder photo, then compare.

## Step by step
| Step | What happens | Algorithm | Why this one |
|---|---|---|---|
| 1. Read photo | Decode, apply camera rotation | OpenCV | Phone photos are often stored sideways |
| 2. Find faces | Box plus 5 points (eyes, nose, mouth corners) | **YuNet**, a small CNN | 0.2 MB, milliseconds on CPU, built into OpenCV |
| 3. Align | Rotate and crop so eyes and mouth sit in fixed places | `alignCrop` | The recogniser expects aligned faces; head tilt matters less |
| 4. Embed | Face to 128 numbers, scaled to length 1 | **SFace** (int8) | Small, accurate enough, free to use |
| 5. Compare | Dot product of two unit vectors = **cosine similarity** | NumPy | Instant for 50 people |
| 6. Assign | Strongest pair first, each name once | Greedy matching | Simple, easy to explain |
| 7. Decide | >= 0.44 name; 0.36 to 0.44 maybe; else unknown | Thresholds | Measured, see RESEARCH.md |

## Questions you may be asked

**Why not train a model?** One photo per person is too little, and the demo folder is unseen.

**What is int8?** Model weights stored as 8-bit integers instead of 32-bit floats. The file
is about 4 times smaller. In our test accuracy dropped slightly (97.9% to 97.1% at 0.44) and
speed did not improve on this laptop.

**What is the score in the list?** Cosine similarity to the closest folder photo. It is not a
percentage of certainty.

**How were thresholds chosen?** On LFW. At 0.44 about 1 stranger in 1000 got a name. Between
0.36 and 0.44 we say "maybe"; counting those, about 5 strangers in 100 got some name, which
is why "maybe" asks for a human check.

**Greedy or optimal assignment?** Greedy. The Hungarian algorithm maximises the total score,
but would need SciPy or more code, and with scores this well separated it should rarely differ
(not measured).

**Why is it edge deployable?** About 10 MB of models, two Python packages, CPU only. On an
i5-11400H a 4000x1600 image with 10 faces took about 0.1 s. The installed environment is about
200 MB, mostly OpenCV. **It has not been tried on a Raspberry Pi or other edge board.**

**Privacy?** Server listens on 127.0.0.1 only, refuses other host names, keeps face vectors in
memory only, and logs no names.

**Where can it fail?** Very small, blurred, side-on or covered faces; old folder photos;
twins or close relatives; populations under-represented in training data.

**Scaling to thousands of people?** The comparison stays fast, but the chance of a stranger
resembling somebody grows, so thresholds must be raised and re-measured.

**What would you do next?** Test on real office photos, allow several photos per person,
benchmark a stronger recogniser whose licence allows the use, try a Raspberry Pi.

## Code map
- `facefinder/engine.py`: steps 1 to 7
- `app.py`: the server (`/api/reset`, `/api/enroll`, `/api/identify`)
- `facefinder/static/app.js`: folder reading, drawing boxes, list, export
