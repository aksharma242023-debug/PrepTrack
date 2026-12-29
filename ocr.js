"use strict";

// Validate file signatures too. A renamed text file is not an image.
async function documentKind(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const header = String.fromCharCode(...bytes);
  if (header.startsWith("%PDF-")) return "pdf";
  if (header.startsWith("\xff\xd8\xff") || header.startsWith("\x89PNG\r\n\x1a\n") ||
      (header.startsWith("RIFF") && header.slice(8) === "WEBP")) return "image";
  throw new Error("Choose a PDF, JPEG, PNG or WebP file.");
}

function needsRecognition(text, hasImage) {
  const content = text.replace(/^\s*(?:page\s*)?\d+(?:\s*(?:of|\/)\s*\d+)?\s*$/gim, "").trim();
  if (!content || !/[\p{L}\p{N}]/u.test(content)) return true;
  // A scan can have a selectable page number or a short running header.
  return hasImage && content.replace(/\s/g, "").length < 60 && !/^(?:Q\s*\d+|Unit\s+\w+)/im.test(content);
}

function cleanRecognition(raw) {
  const lines = [];
  const warnings = new Set();
  for (const original of raw.split(/\r?\n/)) {
    let line = original.trimEnd();
    if (!line.trim()) continue;
    if (/^\s*(?:roll\s*(?:no\.?|number)\b|page\s+\d+(?:\s*(?:of|\/)\s*\d+)?\s*$|\d+\s*\/\s*\d+\s*$|p\.?\s*t\.?\s*o\.?\s*$|(?:time|duration)\s*[:=-]|(?:general\s+)?instructions?\s*:?$|bloom['’]?s?\s+taxonomy\b|\[?BL\s*[:=-]?\s*\d+\]?$)/i.test(line)) continue;
    if (/^\s*\d+[.)]\s+(?:attempt (?:all|any)|answer (?:all|any)|choose any|read (?:the )?instructions|write your|use of|all questions|each question|do not)\b/i.test(line)) {
      line = line.replace(/^\s*\d+[.)]\s+/, "");
      if (!/^(?:attempt|answer) all questions/i.test(line)) continue;
    }
    const fixed = line.replace(/^(\s*)Q[lI](?=[.:(\s]|$)/, "$1Q1");
    if (fixed !== line) warnings.add("Check the corrected number or subpart: " + fixed.trim().slice(0, 65));
    if (/[�□]|(?:\b[OoIlBS]+\s+marks?\b)|(?:\d{3,}\s+marks?\b)|(?:\[\s*\d+\s*\]$)|^\s*Q[^\d.\s]/i.test(fixed)) {
      warnings.add("Check this line against the page: " + fixed.trim().slice(0, 80));
    }
    lines.push(fixed);
  }
  return { text: lines.join("\n"), warnings: [...warnings] };
}

function reconstructPages(pages) {
  const warnings = [];
  const lines = [];
  let previousPart = 0;
  const firstLines = pages.map(page => page.text.trim().split("\n")[0].trim());
  pages.forEach((page, index) => {
    const result = cleanRecognition(page.text);
    for (const message of result.warnings) warnings.push("Page " + (index + 1) + ": " + message);
    for (let line of result.text.split("\n")) {
      if (index && line.trim() === firstLines[index] && firstLines.indexOf(line.trim()) < index &&
          /(?:examination|semester|subject code|university)/i.test(line)) continue;
      if (/^\s*Q\.?\s*\d+/i.test(line)) previousPart = 0;
      // Only repair a plausible next label, never an "if" expression inside code.
      const suspect = line.match(/^\s*\(([ilI]{1,2}[flI])\)\s+(?:which|what|describe|explain|define|discuss|how|why|write|compare|calculate|find|derive|prove|show|list|give|state|apply)\b/i);
      if (suspect && /[lf]/i.test(suspect[1]) && previousPart === suspect[1].length - 1) {
        const corrected = "i".repeat(suspect[1].length);
        warnings.push("Page " + (index + 1) + ": check (" + suspect[1] + ") read as (" + corrected + ").");
        line = line.replace("(" + suspect[1] + ")", "(" + corrected + ")");
      }
      const label = line.match(/^\s*\(([ivx]+)\)\s/i);
      if (label) previousPart = unitNumber(label[1]);
      lines.push(line);
    }
  });
  const numbers = lines.map(line => line.match(/^\s*Q\.?\s*(\d+)\b/i)).filter(Boolean).map(m => Number(m[1]));
  if (numbers.some((n, i) => n > (numbers[i - 1] || 0) + 1)) warnings.push("Check for missing question numbers or pages.");
  return { text: lines.join("\n"), warnings };
}

// Catch small OCR differences at the same sitting without silently discarding a different paper.
function similarPaper(a, b) {
  const tokens = paper => new Set(paper.questions.flatMap(q => normalizePaperText(q.text).split(" ")));
  const left = tokens(a);
  const right = tokens(b);
  let common = 0;
  for (const word of left) if (right.has(word)) common++;
  return common >= 5 && common / Math.max(left.size, right.size) >= 0.8;
}

async function recognizePages(pages, read, signal, update, retry = false) {
  for (const [index, page] of pages.entries()) {
    signal.throwIfAborted();
    // Keep a completed reading intact until its retry succeeds.
    if (page.done && !retry) continue;
    if (page.selectable) {
      page.error = "Enter the missing PDF text or remove this page.";
      continue;
    }
    page.error = "";
    update(index);
    try {
      const result = await read(page);
      signal.throwIfAborted();
      if (!result.text.trim()) throw new Error("No readable text. Check the crop and rotation, or type the text.");
      page.text = result.text;
      page.uncertain = result.uncertain;
      page.done = true;
    } catch (error) {
      signal.throwIfAborted();
      page.error = error.message || "Unable to read this page.";
    }
  }
}

// Tesseract.js 6.0.1 worker messages mirror its createWorker.js. Owning the
// Worker lets Cancel stop even the first language download or WASM startup.
function localReader(signal, progress) {
  const base = new URL("vendor/tesseract/", document.baseURI).href;
  let worker;
  let job = 0;
  let rejectJob;
  function stop() {
    worker?.terminate();
    worker = null;
    rejectJob?.(new Error("Recognition stopped."));
    rejectJob = null;
  }
  signal.addEventListener("abort", stop, { once: true });
  function send(action, payload) {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
      rejectJob = reject;
      worker.onerror = () => reject(new Error("Local OCR could not start. Use the local server."));
      worker.onmessage = ({ data: message }) => {
        if (message.status === "progress") {
          if (message.data.status === "recognizing text") progress(message.data.progress);
        } else if (message.status === "resolve") resolve(message.data);
        else if (message.status === "reject") reject(new Error("OCR failed. Retry or enter the text manually."));
      };
      worker.postMessage({ workerId: "preptrack", jobId: String(++job), action, payload });
    });
  }
  async function read(page) {
    try {
      if (!worker) {
        signal.throwIfAborted();
        worker = new Worker(base + "worker.min.js");
        await send("load", { options: { corePath: base, lstmOnly: true } });
        await send("loadLanguage", { langs: "eng", options: { langPath: base, gzip: true, cacheMethod: "none", lstmOnly: true } });
        await send("initialize", { langs: "eng", oem: 1, config: {} });
      }
      const canvas = await pageCanvas(page, 2600, page.enhance);
      let image;
      try {
        const png = await new Promise(resolve => canvas.toBlob(resolve));
        image = new Uint8Array(await png.arrayBuffer());
      } finally {
        canvas.width = canvas.height = 0;
      }
      const result = await send("recognize", { image, options: { rotateAuto: true }, output: { text: true, tsv: true } });
      const uncertain = new Set();
      for (const line of (result.tsv || "").split("\n")) {
        const fields = line.split("\t");
        if (fields[0] === "5" && Number(fields[10]) < 65 && fields[11]?.trim()) uncertain.add(fields[11]);
      }
      return { text: result.text, uncertain: [...uncertain].slice(0, 20) };
    } catch (error) {
      stop();
      throw error;
    }
  }
  return { read, stop };
}
