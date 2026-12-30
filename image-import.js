"use strict";

const scanControl = name => document.getElementById("scan-" + name);
const scanDialog = scanControl("dialog");
let scanSession = null;

function cameraInput(callback) {
  const input = element("input");
  input.type = "file";
  input.accept = "image/jpeg,image/png,image/webp";
  input.setAttribute("capture", "environment");
  input.addEventListener("change", () => callback([...input.files]), { once: true });
  input.click();
}

function reviewScans(pages, name, paper) {
  return new Promise(resolve => {
    scanSession = { pages, index: 0, resolve, version: 0, paper };
    scanControl("heading").textContent = "Review pages · " + name;
    scanControl("use").textContent = paper ? "Review questions" : "Review syllabus";
    scanControl("status").textContent = "";
    setScanBusy(false);
    scanDialog.showModal();
    selectScan(0);
  });
}

function closeScan(accept) {
  if (!scanSession) return;
  const session = scanSession;
  session.controller?.abort();
  scanSession = null;
  scanDialog.close();
  scanControl("preview").replaceChildren();
  scanControl("pages").replaceChildren();
  scanControl("text").value = "";
  scanControl("warning").textContent = "";
  scanControl("heading").textContent = "Review pages";
  session.resolve(accept ? session.pages : null);
}

function currentScan() {
  return scanSession.pages[scanSession.index];
}

function setScanBusy(busy) {
  scanControl("tools").disabled = busy;
  scanControl("tools").hidden = busy;
  scanControl("stop").hidden = scanControl("progress").hidden = !busy;
  scanControl("read").hidden = busy;
  scanControl("use").hidden = busy;
  scanControl("close").disabled = busy;
  scanControl("progress").value = 0;
}

function scanReady() {
  const ready = scanSession.pages.every(page => page.done && page.text.trim());
  scanControl("read").hidden = ready;
  scanControl("use").hidden = !ready;
  scanControl("retry").hidden = !currentScan().file;
}

function selectScan(index) {
  const session = scanSession;
  session.index = index;
  const page = currentScan();
  const total = session.pages.length;
  scanControl("back").disabled = !index;
  scanControl("next").disabled = index === total - 1;
  scanControl("remove").disabled = total === 1;
  scanControl("text").value = page.text;
  scanControl("page-label").textContent = "Page " + (index + 1) + " of " + total + " · Editable text";
  scanControl("image").hidden = !page.file;
  scanControl("enhance").checked = !!page.enhance;
  for (const input of scanControl("crop").querySelectorAll("input")) input.value = 0;
  const warning = scanControl("warning");
  warning.textContent = page.error || (page.uncertain?.length ? "Check these readings: " + page.uncertain.join(", ") : "");
  warning.hidden = !warning.textContent;
  const strip = scanControl("pages");
  strip.replaceChildren();
  session.pages.forEach((item, i) => {
    const button = action("Page " + (i + 1) + (item.error || item.uncertain?.length ? " !" : item.done ? " ✓" : ""), () => {
      selectScan(i);
      strip.children[i].focus();
    });
    button.setAttribute("aria-pressed", String(index === i));
    strip.append(button);
  });
  strip.children[index].scrollIntoView({ block: "nearest", inline: "nearest" });
  scanReady();
  renderScanImages(page.enhance);
}

async function renderScanImages(enhance) {
  const session = scanSession;
  const version = ++session.version;
  const stale = () => session !== scanSession || session.version !== version;
  const page = currentScan();
  const preview = scanControl("preview");
  preview.replaceChildren();
  scanControl("compare").textContent = enhance ? "Show original" : "Show processed";
  if (page.file) {
    try {
      const canvas = await pageCanvas(page, 1000, enhance);
      if (stale()) return;
      canvas.setAttribute("aria-label", "Page preview");
      preview.append(canvas);
    } catch {
      if (stale()) return;
      preview.textContent = "Image unavailable. Remove the page or enter its text.";
    }
  }
  for (const [i, item] of session.pages.entries()) {
    if (!item.file) continue;
    if (!item.thumb) {
      try {
        const thumb = await pageCanvas(item, 96);
        if (stale()) return;
        item.thumb = thumb.toDataURL("image/jpeg");
        thumb.width = thumb.height = 0;
      } catch { continue; }
    }
    if (stale()) return;
    const button = scanControl("pages").children[i];
    if (button.querySelector("img")) continue;
    const img = element("img");
    img.alt = "";
    img.src = item.thumb;
    button.prepend(img);
  }
}

function moveScan(direction) {
  const { pages, index } = scanSession;
  const [page] = pages.splice(index, 1);
  pages.splice(index + direction, 0, page);
  selectScan(index + direction);
}

function changeScan(edit) {
  const page = currentScan();
  if (page.text && !window.confirm("This changes the image and clears this page’s text. Continue?")) {
    scanControl("enhance").checked = page.enhance;
    return;
  }
  edit(page);
  resetReading(page);
  scanControl("status").textContent = "";
  selectScan(scanSession.index);
}

async function appendScans(files) {
  const session = scanSession;
  if (!session) return;
  const start = session.pages.length;
  for (const file of files) {
    const kind = await documentKind(file).catch(() => "");
    if (session !== scanSession || session.controller) return;
    if (kind === "image") session.pages.push(imagePage(file));
    else scanControl("status").textContent = "Use JPEG, PNG or WebP for added pages.";
  }
  if (session.pages.length > start) selectScan(start);
}

async function runScans(single) {
  const session = scanSession;
  if (session.controller) return;
  if (single) {
    const page = currentScan();
    if (page.text && !window.confirm("Replace this page’s text with a new reading?")) return;
  }
  const controller = new AbortController();
  session.controller = controller;
  session.version++;
  setScanBusy(true);
  scanControl("stop").focus();
  const status = scanControl("status");
  const total = session.pages.length;
  let index = session.index;
  const progress = value => {
    const percent = Math.min(100, Math.round(value * 100));
    const heading = session.paper ? "Extracting question paper..." : "Extracting syllabus...";
    status.textContent = heading + " Processing page " + (index + 1) + " of " + total +
      (value ? " · Extracting text — " + percent + "%" : " · Preparing to read pages");
    scanControl("progress").value = percent;
  };
  const reader = localReader(controller.signal, progress);
  try {
    await recognizePages(single ? [currentScan()] : session.pages, reader.read, controller.signal, i => {
      index = single ? session.index : i;
      progress(0);
    }, single);
    const failed = session.pages.findIndex(page => page.error);
    if (failed >= 0) index = failed;
    status.textContent = failed >= 0 ? "Check the highlighted page. Retry or enter its text." :
      "Check the text before continuing. Nothing has been saved.";
  } catch {
    if (session === scanSession) status.textContent = "Stopped. Completed pages are kept.";
  } finally {
    reader.stop();
    session.controller = null;
    if (session === scanSession) {
      setScanBusy(false);
      selectScan(index);
    }
  }
}

for (const label of ["Left", "Top", "Right", "Bottom"]) {
  const input = element("input");
  input.type = "number";
  input.min = 0;
  input.max = 95;
  scanControl("crop").append(labelledImportField(label + " %", input));
}

scanControl("trim").onclick = () => {
  const inputs = [...scanControl("crop").querySelectorAll("input")];
  const [left, top, right, bottom] = inputs.map(input => Number(input.value) / 100);
  if (inputs.some(input => !input.checkValidity()) || left + right >= 0.98 || top + bottom >= 0.98) {
    scanControl("status").textContent = "Reduce the crop to keep some page area.";
    return;
  }
  changeScan(page => {
    const [x, y, w, h] = page.crop;
    page.crop = [x + w * left, y + h * top, w * (1 - left - right), h * (1 - top - bottom)];
  });
};
scanControl("reset").onclick = () => changeScan(page => { page.crop = [0, 0, 1, 1]; });
scanControl("left").onclick = () => changeScan(page => turnPage(page, -1));
scanControl("right").onclick = () => changeScan(page => turnPage(page, 1));
scanControl("split").onclick = () => changeScan(page => {
  scanSession.pages.splice(scanSession.index, 1, ...splitSpread(page));
});
scanControl("enhance").onchange = event => changeScan(page => { page.enhance = event.target.checked; });
scanControl("compare").onclick = () => renderScanImages(scanControl("compare").textContent === "Show processed");
scanControl("back").onclick = () => moveScan(-1);
scanControl("next").onclick = () => moveScan(1);
scanControl("remove").onclick = () => {
  const { pages, index } = scanSession;
  if (currentScan().text && !window.confirm("Remove this page and its text?")) return;
  pages.splice(index, 1);
  selectScan(Math.min(index, pages.length - 1));
};
scanControl("add").onclick = () => scanControl("files").click();
scanControl("files").onchange = event => {
  appendScans([...event.target.files]);
  event.target.value = "";
};
scanControl("camera").onclick = () => cameraInput(appendScans);
scanControl("read").onclick = () => runScans(false);
scanControl("retry").onclick = () => runScans(true);
scanControl("text").oninput = event => {
  const page = currentScan();
  page.text = event.target.value;
  page.done = !!page.text.trim();
  page.error = "";
  scanControl("warning").hidden = !page.uncertain?.length;
  scanReady();
};
scanControl("stop").onclick = () => scanSession.controller?.abort();
scanControl("close").onclick = () => closeScan(false);
scanControl("use").onclick = () => closeScan(true);
scanDialog.oncancel = event => {
  event.preventDefault();
  if (scanSession.controller) scanSession.controller.abort();
  else closeScan(false);
};

// Each PDF stays separate. Photos selected together represent one document.
async function readDocuments(files, paper, active) {
  const sources = [];
  const errors = [];
  let photos;
  for (const file of files) {
    if (!active()) break;
    try {
      const kind = await documentKind(file);
      if (kind === "image") {
        if (!photos) {
          photos = { name: file.name, pages: [], warnings: [] };
          sources.push(photos);
        }
        photos.pages.push(imagePage(file));
      } else {
        sources.push(await extractPdf(await loadPdfJs(), file, active));
      }
    } catch (error) {
      errors.push(file.name + ": " + (error.message?.startsWith("Choose") ? error.message : describePdfError(error)));
    }
  }
  const reviewed = [];
  for (const source of sources) {
    if (!active()) break;
    if (source.pages.some(page => page.file)) {
      const pages = await reviewScans(source.pages, source.name, paper);
      if (!pages) continue;
      source.scanned = true;
      source.pages = pages.map((page, index) => ({ ...page, number: index + 1, rows: undefined }));
      source.warnings.push("Check the recognised text against your pages, especially marks and symbols.");
      for (const page of source.pages) {
        if (page.uncertain?.length) source.warnings.push("Page " + page.number + " · Check: " + page.uncertain.join(", "));
      }
    }
    reviewed.push(source);
  }
  return { sources: reviewed, errors };
}

function scanSources(pages) {
  const details = element("details", "", "scan-source");
  details.append(element("summary", "Compare with source pages"));
  const select = element("select");
  select.setAttribute("aria-label", "Source page");
  pages.forEach((page, i) => select.add(new Option("Page " + (i + 1), i)));
  const preview = element("div");
  const show = async () => {
    preview.replaceChildren();
    if (!details.open) return;
    const index = select.selectedIndex;
    const page = pages[index];
    try {
      const image = page.file ? await pageCanvas(page, 1400) : element("pre", page.text);
      if (details.open && select.selectedIndex === index) preview.replaceChildren(image);
    } catch { preview.textContent = "Source preview unavailable."; }
  };
  select.onchange = show;
  details.ontoggle = show;
  details.append(select, preview);
  return details;
}
