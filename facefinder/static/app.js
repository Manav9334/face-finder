"use strict";

const $ = (id) => document.getElementById(id);
const COLORS = { match: "#12803c", maybe: "#b86e00", unknown: "#c2312b" };
const IMAGE_FILE = /\.(jpe?g|png|bmp|webp)$/i;

let enrolled = 0;
let busy = false;
let photo = null;   // ImageBitmap of the group photo
let faces = [];
let active = -1;    // face highlighted from the list or the photo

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
  $("folder").disabled = value;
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
  $("resultsCard").hidden = true;
  $("canvas").hidden = true;
  $("empty").hidden = false;
}

// Step 1: send the folder's photos one by one, so progress is visible.
$("folder").addEventListener("change", async (event) => {
  // Only the folder itself, not sub-folders.
  const files = [...event.target.files].filter((file) =>
    IMAGE_FILE.test(file.name) && file.webkitRelativePath.split("/").length <= 2);
  const skipped = [...event.target.files]
    .filter((file) => /\.(heic|heif|gif|tiff?|avif)$/i.test(file.name))
    .map((file) => `${file.name}: format not supported, save it as JPG`);
  event.target.value = "";
  const names = [], warnings = [];
  enrolled = 0;
  clearResults();
  setBusy(true);
  $("progress").hidden = false;
  $("progress").max = files.length || 1;
  try {
    await post("/api/reset");
    for (const [index, file] of files.entries()) {
      $("folderStatus").textContent = `Reading ${index + 1} of ${files.length}…`;
      try {
        const reply = await post(`/api/enroll?filename=${encodeURIComponent(file.name)}`, file);
        names.push(reply.name);
        if (reply.warning) warnings.push(`${file.name}: ${reply.warning}`);
      } catch (error) {
        skipped.push(`${file.name}: ${error.message}`);
      }
      $("progress").value = index + 1;
    }
    enrolled = names.length;
    $("folderStatus").textContent = files.length
      ? `${enrolled} people ready.` : "No JPG, PNG, BMP or WEBP photos in that folder.";
    $("photoStatus").textContent = enrolled ? "Choose or drop a group photo." : "Open a folder first.";
  } catch (error) {
    $("folderStatus").textContent = error.message;
  }
  const issues = [...skipped, ...warnings];
  fillDetails("problems", issues, `${issues.length} file(s) need attention`);
  fillDetails("people", names.sort((a, b) => a.localeCompare(b)));
  $("progress").hidden = true;
  setBusy(false);
});

// Step 2: identify everyone in the group photo.
async function identify(file) {
  if (!file || busy) return;
  if (!enrolled) { $("photoStatus").textContent = "Open a folder first."; return; }
  clearResults();
  setBusy(true);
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

const label = (face) =>
  face.status === "match" ? face.name :
  face.status === "maybe" ? `${face.name}?` : "unknown";

function draw() {
  const canvas = $("canvas");
  canvas.width = photo.width;
  canvas.height = photo.height;
  const g = canvas.getContext("2d");
  g.drawImage(photo, 0, 0);
  const unit = Math.max(photo.width, photo.height) / 1000;
  faces.forEach((face, index) => {
    const [x, y, w, h] = face.box;
    const color = COLORS[face.status];
    g.strokeStyle = color;
    g.lineWidth = unit * (index === active ? 7 : 3);
    g.setLineDash(face.status === "maybe" ? [unit * 10, unit * 6] : []);
    g.strokeRect(x, y, w, h);

    // Number + name under the face; font shrinks on small faces to limit overlap.
    const size = Math.max(unit * 11, Math.min(unit * 20, w / 6));
    g.font = `600 ${size}px "Segoe UI", sans-serif`;
    const text = `${index + 1}. ${label(face)}`;
    const width = g.measureText(text).width + size * 0.6;
    const height = size * 1.4;
    const left = Math.max(0, Math.min(photo.width - width, x + w / 2 - width / 2));
    // Neighbouring labels alternate rows so they do not cover each other.
    const top = Math.min(photo.height - height, y + h + (index % 2) * height);
    g.fillStyle = color;
    g.fillRect(left, top, width, height);
    g.fillStyle = "#fff";
    g.textBaseline = "middle";
    g.fillText(text, left + size * 0.3, top + height / 2);
  });
}

function highlight(index) {
  active = index;
  [...$("results").children].forEach((item, i) => item.classList.toggle("active", i === index));
  draw();
}

// Step 3: labelled photo and the matching list.
function show() {
  active = -1;
  $("empty").hidden = true;
  $("canvas").hidden = false;
  draw();
  $("resultsCard").hidden = false;
  const count = (status) => faces.filter((f) => f.status === status).length;
  $("summary").textContent = `${faces.length} faces: ${count("match")} recognised, ` +
    `${count("maybe")} maybe, ${count("unknown")} unknown. Numbered left to right.`;
  $("results").replaceChildren(...faces.map((face, index) => {
    const item = document.createElement("li");
    item.className = face.status;
    item.tabIndex = 0;
    const thumb = document.createElement("canvas");
    thumb.width = thumb.height = 88;
    const [x, y, w, h] = face.box;
    const side = Math.max(w, h);
    thumb.getContext("2d").drawImage(
      photo, x + w / 2 - side / 2, y + h / 2 - side / 2, side, side, 0, 0, 88, 88);
    const text = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = `${index + 1}. ${face.status === "unknown" ? "Unknown" : face.name}`;
    const status = document.createElement("small");
    status.textContent = { match: "Recognised", maybe: "Maybe, please check",
                           unknown: "Not in the folder" }[face.status];
    text.append(name, status);
    const score = document.createElement("span");
    score.className = "score";
    score.title = "Similarity to the closest folder photo (not a probability)";
    score.textContent = face.score.toFixed(2);
    item.append(thumb, text, score);
    item.addEventListener("mouseenter", () => highlight(index));
    item.addEventListener("focus", () => highlight(index));
    item.addEventListener("mouseleave", () => highlight(-1));
    return item;
  }));
}

$("canvas").addEventListener("click", (event) => {
  const rect = event.target.getBoundingClientRect();
  const x = (event.clientX - rect.left) * photo.width / rect.width;
  const y = (event.clientY - rect.top) * photo.height / rect.height;
  const index = faces.findIndex(({ box: [bx, by, w, h] }) =>
    x >= bx && x <= bx + w && y >= by && y <= by + h);
  highlight(index);
  if (index >= 0) $("results").children[index].scrollIntoView({ block: "nearest" });
});

function download(blob, filename) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

$("saveImage").addEventListener("click", () => {
  highlight(-1);
  $("canvas").toBlob((blob) => download(blob, "labelled-photo.jpg"), "image/jpeg", 0.92);
});

$("saveCsv").addEventListener("click", () => {
  // Leading =+-@ would be run as a formula by spreadsheet programs.
  const cell = (value) => `"${String(value).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const rows = [["number", "name", "status", "similarity"],
    ...faces.map((f, i) => [i + 1, f.status === "unknown" ? "unknown" : f.name,
                            f.status, f.score.toFixed(3)])];
  download(new Blob(["﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n")],
                    { type: "text/csv" }), "who-is-in-the-photo.csv");
});
