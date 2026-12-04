# Architecture

![Architecture diagram](docs/architecture.svg)

Made with [archify](https://github.com/tt-a1i/archify) 3.3.4. Source:
[docs/architecture.architecture.json](docs/architecture.architecture.json).
Interactive version: open `docs/architecture.html` in a browser.

## Flow
1. The page sends each folder photo to the local server, one at a time (progress bar).
2. YuNet finds the face (the largest if several), SFace turns it into 128 numbers.
3. Name and vector are kept in memory.
4. For the group photo every face is embedded and compared with all vectors.
5. Pairs are assigned strongest first, each name used at most once.
6. The server returns boxes, names and status; the page draws them and builds the list.

## Trade-offs

| Chose | Gave up | Why |
|---|---|---|
| SFace int8 | Some accuracy against larger models | 10 MB, CPU only, edge friendly |
| OpenCV + NumPy only | Ready-made extras of bigger frameworks | Fewer things to break on another computer |
| Python built-in web server | Features of FastAPI/Flask; many users at once | One user on one laptop; no extra dependency |
| Web page in the browser | A native window | Easy to make clear and good looking; same on every OS |
| Plain HTML/CSS/JS | A UI framework | No build step, works offline |
| Gallery in memory | Reopen the folder after a restart | No face data stored on disk |
| Three answers (name / maybe / unknown) | A simple yes or no | Honest about borderline cases |
| One name per photo | A person appearing twice (collage, mirror) gets only one label | Stops two faces claiming one name |
| Models committed to the repo | About 10 MB larger clone | Works after clone without a model download |
