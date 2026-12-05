# Who is in the photo? (Task A)

An office app that names the people in a group photo. You give it one photo of each person,
then a group photo. It marks every face with a name, or "unknown" if the person is not in
your list.

It runs on an ordinary laptop with no GPU. Nothing is sent over the internet.

## Setup

You need Python 3.10 or newer. On Windows, tick "Add to PATH" while installing it.

```
git clone https://github.com/Manav9334/face-finder.git
cd face-finder
```

Then on Windows double-click `run.bat`. On Linux or macOS run `sh run.sh`.

The first start downloads two Python packages, OpenCV and NumPy, so it needs internet that
one time. The face models are already in the repo. After setup you can turn the network off.

The app opens in your browser at http://127.0.0.1:8000. If that port is busy it picks
another one and prints the address in the terminal.

## Using it

**1. Add people.** The file name becomes the person's name, so `Priya Sharma.jpg` is shown
as Priya Sharma.

- **Open folder** loads a whole folder and replaces the current list. Windows hides the files
  in this window. Just click Upload.
- **Add photos** adds one or several photos to the list.

**2. Choose the group photo,** or drag it onto the page.

**3. Read the result.**

| Box colour | Meaning |
|---|---|
| Green | Recognised |
| Orange, dashed | Maybe. The name has a "?" and someone should check it |
| Red | Unknown |

Click a face to see it next to the saved photo, and confirm or reject the name. The tiles at
the top filter the faces. "Not seen" lists the people who are missing from the photo. You can
save the labelled picture, or the list as a CSV file.

## What photos work

- JPG, PNG, BMP or WEBP. iPhone HEIC files need to be saved as JPG first.
- One clear, front-facing face in each saved photo works best.
- In the group photo, faces should be sharp and at least about 40 pixels wide.
- Sub-folders are ignored. Any file the app could not use is listed on screen with the reason.

## How well it does

On the public LFW dataset, with 50 people and one photo each, 97.1% of known faces were
recognised and 0.10% of strangers were wrongly given a confident name. LFW is easier than
real office photos, so expect lower numbers there. Details and limits are in
[RESEARCH.md](RESEARCH.md).

## Tests and measurements

```
.venv\Scripts\python -m unittest discover tests
```

To repeat the measurements, download [LFW](https://ndownloader.figshare.com/files/5976018)
(about 180 MB), extract it to `data/lfw_raw/lfw`, and run:

```
.venv\Scripts\python scripts\evaluate.py data\lfw_raw\lfw
.venv\Scripts\python scripts\make_demo_data.py data\lfw_raw\lfw data\demo
.venv\Scripts\python scripts\face_size.py data\demo
```

The second command also gives you a practice set: 50 people in `data\demo\people` and a
group picture `data\demo\group.jpg`.

## What is where

```
app.py                 local web server
facefinder/engine.py   finds faces, compares them, picks names
facefinder/static/     the web page
models/                YuNet (MIT) and SFace (Apache-2.0) with their licences
scripts/, tests/       measurements and tests
```

More: [RESEARCH.md](RESEARCH.md) (what was compared), [ARCHITECTURE.md](ARCHITECTURE.md)
(design and trade-offs) and [AI_COLLAB.md](AI_COLLAB.md) (how AI was used).
