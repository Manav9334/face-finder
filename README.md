# FaceFinder: who is in the photo? (Task A)

Open a folder of named portraits, add a group photo, and see who each person is.
Runs fully offline on a normal laptop CPU. No GPU, no cloud, no online API.

## Install and run

You need **Python 3.10 or newer** ([python.org](https://www.python.org/downloads/), tick "Add to PATH").
The face models are already in the repo, so nothing else needs downloading.

**Windows:** double-click `run.bat`.

**Linux / macOS:** `sh run.sh`

The first run installs two packages (OpenCV and NumPy) and **needs internet once**.
After that it works with the network off. The page opens at http://127.0.0.1:8000
(another free port is used if 8000 is busy; the terminal shows the address).

Manual install, if you prefer:

```
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python app.py
```

## How to use

1. **Add the people.** Either way, the file name is the name (`Priya Sharma.jpg` becomes "Priya Sharma"):
   - **Open folder** takes a whole folder and replaces the current list;
   - **Add photos** takes one or more single photos and adds them to the list.

   **Remove all people** empties the list. The browser may say it will "upload" the files;
   they only go to the app on your own computer.
2. **Choose photo:** pick or drag in the group photo.
3. Read the result on the photo and in the list.

The dashboard also lets you:
- click a tile (Recognised, Maybe, Unknown) to show only those faces;
- click a face to compare it with the folder photo, then confirm or reject the name;
- see who from the folder was **not seen** in the photo, and search by name;
- zoom, and hide the names on the photo.

When picking the folder, Windows hides the files inside it. That is normal: click **Upload**.

| Colour | Meaning |
|---|---|
| Green | Recognised |
| Orange, dashed, `Name?` | Maybe. A person should check |
| Red | Unknown (not in the folder) |

You can save the labelled photo or the list as CSV.

Supported formats: JPG, PNG, BMP, WEBP. **HEIC (iPhone) is not supported**; export as JPG.
Photos in sub-folders are ignored. Files without a detectable face are listed on screen.

## Tips for good results

- Folder photos: one clear, front-facing face each.
- Group photo: faces at least about 40 pixels wide, not blurred or heavily covered.

## Check it yourself

```
.venv\Scripts\python -m unittest discover tests
```

To rebuild the accuracy numbers, download [LFW](https://ndownloader.figshare.com/files/5976018)
(about 180 MB), extract it to `data/lfw_raw/lfw`, then:

```
.venv\Scripts\python scripts\evaluate.py data\lfw_raw\lfw
.venv\Scripts\python scripts\make_demo_data.py data\lfw_raw\lfw data\demo
.venv\Scripts\python scripts\face_size.py data\demo
```

`make_demo_data.py` creates a practice folder of 50 people and a 10-face group image.

## Documents

- [docs/EXPLAINED.md](docs/EXPLAINED.md): every choice explained in simple words
- [RESEARCH.md](RESEARCH.md): options compared
- [ARCHITECTURE.md](ARCHITECTURE.md): diagram and trade-offs
- [AI_COLLAB.md](AI_COLLAB.md): how the AI was used and steered

## Layout

```
app.py                 local web server
facefinder/engine.py   detect, embed, match
facefinder/static/     the web page
models/                YuNet (MIT) and SFace int8 (Apache-2.0), with licences
scripts/  tests/       measurements and tests
```
