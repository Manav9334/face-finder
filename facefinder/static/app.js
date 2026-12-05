"use strict";

const $ = (id) => document.getElementById(id);
const COLORS = { match: "#12803c", maybe: "#b86e00", unknown: "#c2312b" };
const IMAGE_FILE = /\.(jpe?g|png|bmp|webp)$/i;

let enrolled = 0;
let busy = false;
let lastPhoto = null;  // the group photo file, to re-check after people change
let photo = null;   // ImageBitmap of the group photo
let faces = [];
let active = -1;    // face under the pointer
let selected = -1;  // face opened in the detail panel
let filter = "all";
let tab = "in";
let zoom = 1;
const portraits = new Map();  // name -> address of that person's folder photo (this tab only)

async function post(url, body) {
  let response;
  try {
    response = await fetch(url, { method: "POST", body, headers: { "X-FaceFinder": "1" } });
  } catch {
    throw new Error("The app is not running. Start it again and reload this page.");
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function setBusy(value) {
  busy = value;
  const photoOff = value || !enrolled;
  $("folder").disabled = $("singles").disabled = $("clearPeople").disabled = value;
  $("photo").disabled = photoOff;
  $("photoButton").setAttribute("aria-disabled", photoOff);
}

function fillDetails(id, items, title) {
  const box = $(id);
  box.hidden = !items.length;
  if (title) box.querySelector("summary").textContent = title;
  box.querySelector("ul").replaceChildren(...items.map((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }));
}

function clearResults() {
  faces = [];
  photo = null;
  active = selected = -1;
  $("viewport").hidden = true;
  $("toolbar").hidden = true;
  $("detail").hidden = true;
  $("empty").hidden = false;
  refresh();
}

// Step 1: send people's photos one by one, so progress is visible.
// replace = true starts a new list (folder); false adds to the current one.
async function addPeople(chosen, replace) {
  if (busy || !chosen.length) return;
  // From a folder take only its own files, not sub-folders.
  const files = chosen.filter((file) =>
    IMAGE_FILE.test(file.name) && file.webkitRelativePath.split("/").length <= 2);
  const skipped = chosen
    .filter((file) => /\.(heic|heif|gif|tiff?|avif)$/i.test(file.name))
    .map((file) => `${file.name}: format not supported, save it as JPG`);
  const warnings = [];
  clearResults();
  setBusy(true);
  $("progress").hidden = false;
  $("progress").value = 0;
  $("progress").max = files.length || 1;
  try {
    if (replace) await removeAll();
    for (const [index, file] of files.entries()) {
      $("folderStatus").textContent = `Reading ${index + 1} of ${files.length}…`;
      try {
        const reply = await post(`/api/enroll?filename=${encodeURIComponent(file.name)}`, file);
        portraits.set(reply.name, URL.createObjectURL(file));
        if (reply.warning) warnings.push(`${file.name}: ${reply.warning}`);
      } catch (error) {
        skipped.push(`${file.name}: ${error.message}`);
      }
      $("progress").value = index + 1;
    }
    showPeople(files.length ? "" : "No JPG, PNG, BMP or WEBP photos chosen.");
  } catch (error) {
    $("folderStatus").textContent = error.message;
  }
  const issues = [...skipped, ...warnings];
  fillDetails("problems", issues, `${issues.length} file(s) need attention`);
  $("progress").hidden = true;
  setBusy(false);
  refresh();
  if (enrolled && lastPhoto) identify(lastPhoto);  // update the answers for the new list
}

async function removeAll() {
  await post("/api/reset");
  portraits.forEach((address) => URL.revokeObjectURL(address));
  portraits.clear();
  enrolled = 0;
}

function showPeople(note) {
  enrolled = portraits.size;
  $("folderStatus").textContent = note || (enrolled ? `${enrolled} ${enrolled === 1 ? "person" : "people"} ready.` : "");
  $("photoStatus").textContent = enrolled ? "Choose or drop a group photo." : "Add people first.";
  $("clearPeople").hidden = !enrolled;
  fillDetails("people", [...portraits.keys()].sort((a, b) => a.localeCompare(b)));
}

for (const [id, replace] of [["folder", true], ["singles", false]]) {
  $(id).addEventListener("change", (event) => {
    const chosen = [...event.target.files];
    event.target.value = "";
    addPeople(chosen, replace);
  });
}

$("clearPeople").addEventListener("click", async () => {
  if (busy) return;
  try {
    await removeAll();
    clearResults();
    fillDetails("problems", []);
    showPeople();
    setBusy(false);
  } catch (error) {
    $("folderStatus").textContent = error.message;
  }
});

// Step 2: identify everyone in the group photo.
async function identify(file) {
  if (!file || busy) return;
  if (!enrolled) { $("photoStatus").textContent = "Add people first."; return; }
  clearResults();
  setBusy(true);
  lastPhoto = file;
  $("photoStatus").textContent = "Looking for faces…";
  try {
    const started = performance.now();
    const reply = await post("/api/identify", file);
    // from-image applies the camera rotation, the same way the server does.
    photo = await createImageBitmap(file, { imageOrientation: "from-image" });
    faces = reply.faces;
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    $("photoStatus").textContent = faces.length
      ? `Done in ${seconds} s.` : "No faces found. Try a sharper or larger photo.";
    show();
  } catch (error) {
    $("photoStatus").textContent = error.message;
  }
  setBusy(false);
}

$("photo").addEventListener("change", (event) => {
  identify(event.target.files[0]);
  event.target.value = "";
});

const stage = $("stage");
for (const type of ["dragover", "dragleave", "drop"]) {
  stage.addEventListener(type, (event) => {
    event.preventDefault();
    stage.classList.toggle("drag", type === "dragover");
    if (type === "drop") identify(event.dataTransfer.files[0]);
  });
}

// A person's own check ("yes" / "no") overrides what the model said.
const stateOf = (face) =>
  face.review === "yes" ? "match" : face.review === "no" ? "unknown" : face.status;
const nameOf = (face) => stateOf(face) === "unknown" ? "Unknown" : face.name;
const statusText = (face) =>
  face.review === "yes" ? "Confirmed by you" :
  face.review === "no" ? "Rejected by you" :
  { match: "Recognised", maybe: "Maybe, please check", unknown: "Not in your list" }[face.status];
const visible = (face) => filter === "all" || stateOf(face) === filter;

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function draw(forExport = false) {
  const canvas = $("canvas");
  canvas.width = photo.width;
  canvas.height = photo.height;
  const g = canvas.getContext("2d");
  g.drawImage(photo, 0, 0);
  const unit = Math.max(photo.width, photo.height) / 1000;
  const focus = forExport ? -1 : active >= 0 ? active : selected;
  faces.forEach((face, index) => {
    if (!forExport && !visible(face)) return;
    const [x, y, w, h] = face.box;
    const state = stateOf(face);
    g.strokeStyle = COLORS[state];
    g.lineWidth = unit * (index === focus ? 8 : 3);
    g.setLineDash(state === "maybe" ? [unit * 10, unit * 6] : []);
    g.strokeRect(x, y, w, h);
    if (!$("showLabels").checked && index !== focus) return;

    // Number + name under the face; font shrinks on small faces to limit overlap.
    const size = Math.max(unit * 11, Math.min(unit * 20, w / 6));
    g.font = `600 ${size}px "Segoe UI", sans-serif`;
    const name = state === "unknown" ? "unknown" : state === "maybe" ? `${face.name}?` : face.name;
    const text = `${index + 1}. ${name}`;
    const width = g.measureText(text).width + size * 0.6;
    const height = size * 1.4;
    const left = Math.max(0, Math.min(photo.width - width, x + w / 2 - width / 2));
    // Neighbouring labels alternate rows so they do not cover each other.
    const top = Math.min(photo.height - height, y + h + (index % 2) * height);
    g.fillStyle = COLORS[state];
    g.fillRect(left, top, width, height);
    g.fillStyle = "#fff";
    g.textBaseline = "middle";
    g.fillText(text, left + size * 0.3, top + height / 2);
  });
}

function faceCrop(face, size) {
  const canvas = element("canvas", { width: size, height: size });
  const [x, y, w, h] = face.box;
  const side = Math.max(w, h) * 1.15;
  canvas.getContext("2d").drawImage(
    photo, x + w / 2 - side / 2, y + h / 2 - side / 2, side, side, 0, 0, size, size);
  return canvas;
}

// The opened face: crop from the group photo beside the folder photo, to compare by eye.
function showDetail() {
  const box = $("detail");
  const face = faces[selected];
  box.hidden = !face;
  if (!face) return;
  const state = stateOf(face);
  box.className = state;
  const compare = element("div", { className: "compare" },
    element("figure", {}, faceCrop(face, 240), element("figcaption", {}, "Group photo")));
  if (face.name) {
    compare.append(element("figure", {},
      element("img", { src: portraits.get(face.name), alt: `Saved photo of ${face.name}` }),
      element("figcaption", {}, "Saved photo")));
  }
  const title = element("h2", {}, `${selected + 1}. ${face.name || "Unknown"}`);
  const note = element("p", { className: "state" },
    `${statusText(face)} · similarity ${face.score.toFixed(2)}`);
  const buttons = element("div", { className: "review" });
  const action = (text, review) => buttons.append(element("button", {
    textContent: text,
    onclick: () => { face.review = review; draw(); refresh(); showDetail(); },
  }));
  if (face.name) {
    if (face.review) action("Undo", undefined);
    else { action("Yes, correct", "yes"); action("Not this person", "no"); }
  }
  const close = element("button", { className: "close", textContent: "×", onclick: () => select(-1) });
  close.setAttribute("aria-label", "Close");
  box.replaceChildren(close, title, note, compare, buttons);
}

function select(index) {
  selected = index;
  active = -1;
  draw();
  refresh();
  showDetail();
}

function hover(index) {
  active = index;
  draw();
}

function row(state, picture, title, subtitle, score) {
  const text = element("div", {},
    element("strong", {}, title), element("small", {}, subtitle));
  const item = element("li", { className: state }, picture, text);
  if (score !== undefined) {
    item.append(element("span", { className: "score", textContent: score.toFixed(2),
      title: "Similarity to the closest folder photo (not a probability)" }));
  }
  return item;
}

// Redraw the number tiles and whichever list is open.
function refresh() {
  for (const button of $("stats").children) {
    const key = button.dataset.filter;
    button.querySelector("b").textContent = !photo ? "–" :
      faces.filter((f) => key === "all" || stateOf(f) === key).length;
    button.setAttribute("aria-pressed", key === filter);
  }
  const wanted = $("search").value.trim().toLowerCase();
  const found = (name) => name.toLowerCase().includes(wanted);
  let rows = [];
  if (tab === "in") {
    rows = faces.map((face, index) => ({ face, index }))
      .filter(({ face }) => visible(face) && found(nameOf(face)))
      .map(({ face, index }) => {
        const item = row(stateOf(face), faceCrop(face, 88),
          `${index + 1}. ${nameOf(face)}`, statusText(face), face.score);
        item.tabIndex = 0;
        item.classList.toggle("active", index === selected);
        item.onclick = () => select(index);
        item.onkeydown = (event) => { if (event.key === "Enter") select(index); };
        item.onmouseenter = item.onfocus = () => hover(index);
        item.onmouseleave = () => hover(-1);
        return item;
      });
    $("listNote").textContent = !photo ? "No results yet." :
      rows.length ? "Click a person to compare photos. Numbered left to right." : "Nobody matches.";
  } else {
    const present = new Set(faces.filter((f) => stateOf(f) !== "unknown").map((f) => f.name));
    const absent = [...portraits.keys()].filter((name) => !present.has(name))
      .sort((a, b) => a.localeCompare(b));
    rows = absent.filter(found).map((name) => row("absent",
      element("img", { src: portraits.get(name), alt: "", loading: "lazy" }), name, "In your list"));
    $("listNote").textContent = !photo ? "Add a group photo to see who is missing." :
      `${absent.length} of ${portraits.size} people in your list were not found in this photo.`;
  }
  $("results").replaceChildren(...rows);
}

function setZoom(value) {
  zoom = Math.min(4, Math.max(1, value));
  $("canvas").style.width = `${zoom * 100}%`;
}

// Step 3: show the photo, tiles and list.
function show() {
  filter = "all";
  $("empty").hidden = true;
  $("viewport").hidden = false;
  $("toolbar").hidden = false;
  setZoom(1);
  draw();
  refresh();
}

function faceAt(event) {
  const rect = $("canvas").getBoundingClientRect();
  const x = (event.clientX - rect.left) * photo.width / rect.width;
  const y = (event.clientY - rect.top) * photo.height / rect.height;
  return faces.findIndex((face) => {
    const [bx, by, w, h] = face.box;
    return visible(face) && x >= bx && x <= bx + w && y >= by && y <= by + h;
  });
}

$("canvas").addEventListener("click", (event) => select(faceAt(event)));
$("canvas").addEventListener("mousemove", (event) => {
  const index = faceAt(event);
  $("canvas").style.cursor = index >= 0 ? "pointer" : "default";
  if (index !== active) hover(index);
});
$("canvas").addEventListener("mouseleave", () => hover(-1));

for (const button of $("stats").children) {
  button.addEventListener("click", () => {
    if (!photo) return;
    filter = button.dataset.filter;
    tab = "in";
    pressTab();
    select(-1);
  });
}

const pressTab = () => document.querySelectorAll("[data-tab]").forEach((button) =>
  button.setAttribute("aria-pressed", button.dataset.tab === tab));
document.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", () => {
  tab = button.dataset.tab;
  pressTab();
  refresh();
}));
$("search").addEventListener("input", refresh);
$("showLabels").addEventListener("change", () => draw());
$("zoomIn").addEventListener("click", () => setZoom(zoom + 0.5));
$("zoomOut").addEventListener("click", () => setZoom(zoom - 0.5));

function download(blob, filename) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

$("saveImage").addEventListener("click", () => {
  draw(true);  // the saved picture always has every face
  $("canvas").toBlob((blob) => { download(blob, "labelled-photo.jpg"); draw(); },
                     "image/jpeg", 0.92);
});

$("saveCsv").addEventListener("click", () => {
  // Leading =+-@ would be run as a formula by spreadsheet programs.
  const cell = (value) => `"${String(value).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const rows = [["number", "name", "status", "similarity"],
    ...faces.map((f, i) => [i + 1, stateOf(f) === "unknown" ? "unknown" : f.name,
                            statusText(f), f.score.toFixed(3)])];
  download(new Blob(["﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n")],
                    { type: "text/csv" }), "who-is-in-the-photo.csv");
});
