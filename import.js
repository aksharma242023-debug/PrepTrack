"use strict";

const importDialog = document.querySelector("#syllabus-import");
const importFiles = document.querySelector("#syllabus-files");
const importStatus = document.querySelector("#import-status");
const importControls = document.querySelector("#syllabus-import .import-controls");
const importReview = document.querySelector("#import-review");
const importError = document.querySelector("#import-error");
const importDrafts = document.querySelector("#import-drafts");
const confirmImport = document.querySelector("#confirm-import");
const sourcePane = document.querySelector("#import-source");
const textInput = document.querySelector("#syllabus-text");
const importSummary = document.querySelector("#import-summary");
const importWarnings = document.querySelector("#import-warnings");
const unassignedPanel = document.querySelector("#import-unassigned");
const unassignedLines = unassignedPanel.querySelector("textarea");
const unassignedDestination = document.querySelector("#unassigned-destination");
const pdfBase = new URL("./vendor/pdfjs/", document.baseURI);
let draftSubjects = [];
let setupImports = [];
let importLocation = "";
let importRun = 0;
let unassignedUnits = [];

async function loadPdfJs() {
  const pdfjs = await import(new URL("build/pdf.min.mjs", pdfBase).href);
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("build/pdf.worker.min.mjs", pdfBase).href;
  return pdfjs;
}

async function extractPdf(pdfjs, file, active = () => true) {
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: new URL("cmaps/", pdfBase).href,
    standardFontDataUrl: new URL("standard_fonts/", pdfBase).href,
    wasmUrl: new URL("wasm/", pdfBase).href,
    iccUrl: new URL("iccs/", pdfBase).href,
    isEvalSupported: false,
    stopAtErrors: true,
  });
  const pages = [];
  const warnings = [];
  try {
    const pdf = await task.promise;
    for (let number = 1; number <= pdf.numPages; number += 1) {
      if (!active()) throw new Error("Import closed.");
      const page = await pdf.getPage(number);
      const rows = pdfRows((await page.getTextContent()).items);
      const text = rows.map(pdfRowText).join("\n");
      let hasImage = false;
      if (text.trim() && text.length < 150) {
        const operators = await page.getOperatorList();
        hasImage = operators.fnArray.some(op => op === pdfjs.OPS.paintImageXObject || op === pdfjs.OPS.paintInlineImageXObject);
      }
      if (needsRecognition(text, hasImage)) {
        pages.push({ ...await scanPdfPage(page), number });
      } else {
        pages.push({ number, text, rows, done: true, selectable: true });
        page.cleanup();
      }
    }
  } finally {
    await task.destroy();
  }
  return { name: file.name, pages, warnings };
}

function describePdfError(error) {
  if (error.name === "PasswordException") return "This PDF is password-protected.";
  if (error.name === "InvalidPDFException") return "This file is not a readable PDF.";
  return "Text extraction failed. The PDF may be damaged or unsupported.";
}

function showImportError(message) {
  importError.textContent = message;
  importError.hidden = !message;
}

function labelledImportField(label, control) {
  const field = element("label", label, "field");
  field.append(control);
  return field;
}

function includeField(label, item) {
  const box = checkboxField("include", label, item.include);
  box.querySelector("input").addEventListener("change", (event) => {
    item.include = event.target.checked;
  });
  return box;
}

function subjectDestination(subject) {
  const select = element("select");
  select.add(new Option("Match by name or code, or create new", ""));
  if (importLocation !== "setup") {
    for (const existing of workspace.subjects) select.add(new Option(subjectLabel(existing), existing.id));
  }
  select.value = subject.destination;
  select.addEventListener("change", () => { subject.destination = select.value; });
  return labelledImportField("Assign to subject", select);
}

function numericImportField(label, name, value, onInput, step = "1") {
  const field = inputField(label, name, value ?? "", "number");
  const input = field.querySelector("input");
  input.step = step;
  input.min = step === "1" ? "1" : "0";
  input.addEventListener("input", () => onInput(input.value === "" ? null : input.valueAsNumber));
  return field;
}

function renderDraftUnit(unit, subject) {
  const row = element("div", "", "import-unit");
  const name = inputField("Section title", "unitName", unit.name);
  name.querySelector("input").addEventListener("input", (event) => { unit.name = event.target.value; });
  const topics = element("textarea");
  topics.rows = 3;
  topics.value = unit.topics.join("\n");
  topics.addEventListener("input", () => { unit.topics = getLines(topics.value); });
  row.append(includeField("Include section", unit));
  const fields = element("div", "", "form-grid");
  fields.append(name,
    numericImportField("Unit or experiment number (optional)", "number", unit.number, (value) => { unit.number = value; }),
    numericImportField("Section duration in hours (optional)", "unitHours", unit.teachingHours,
      (value) => { unit.teachingHours = value; }, "any"));
  row.append(fields, labelledImportField("Topics (one per line)", topics));
  if (unit.issue) row.append(element("p", unit.issue, "field-hint"));
  if (unit.suggestedNumber && !unit.number) {
    const suggestion = action(`Use suggested number ${unit.suggestedNumber}`, () => {
      unit.number = unit.suggestedNumber;
      fields.querySelector('[name="number"]').value = unit.number;
      fields.querySelector('[name="number"]').focus();
      suggestion.remove();
    }, "link-button");
    row.append(suggestion);
  }
  row.append(action("Split into a new subject", () => {
    subject.units = subject.units.filter((item) => item !== unit);
    if (!subject.units.length && !subject.name && !subject.code && !subject.destination) {
      draftSubjects = draftSubjects.filter((item) => item !== subject);
    }
    const newSubject = newImportSubject();
    newSubject.type = subject.type;
    newSubject.units.push(unit);
    draftSubjects.push(newSubject);
    renderImportDrafts();
    importDrafts.lastElementChild.querySelector('input[name="subjectName"]').focus();
  }, "link-button"));
  return row;
}

function renderImportDrafts() {
  importDrafts.replaceChildren();
  if (!draftSubjects.length) {
    importDrafts.append(element("p", "No structured sections detected. Add a subject and copy the relevant text into its units.", "field-hint"));
  }
  for (const [index, subject] of draftSubjects.entries()) {
    const card = element("fieldset", "", "surface import-subject");
    card.append(element("legend", `Subject ${index + 1}`), includeField("Include subject", subject));
    const name = inputField("Subject name", "subjectName", subject.name);
    const code = inputField("Subject code (optional)", "subjectCode", subject.code);
    name.querySelector("input").addEventListener("input", (event) => { subject.name = event.target.value; });
    code.querySelector("input").addEventListener("input", (event) => { subject.code = event.target.value; });
    const fields = element("div", "", "form-grid");
    const type = categoryField(subject.type);
    type.querySelector("select").addEventListener("change", (event) => { subject.type = event.target.value; });
    fields.append(name, code, type,
      numericImportField("Teaching duration in hours (optional)", "teachingHours", subject.teachingHours,
        (value) => { subject.teachingHours = value; }, "any"));
    card.append(fields);
    if (subject.semester) {
      const active = workspace?.student.semester;
      const numbered = active?.match(/\d+/)?.[0];
      const mismatch = active && (numbered ? Number(numbered) !== Number(subject.semester) :
        importKey(active) !== importKey(subject.semester));
      const text = mismatch
        ? `Source semester ${subject.semester} differs from your active semester (${active}). Import does not change it.`
        : `Source semester: ${subject.semester} (does not change your semester)`;
      card.append(element("p", text, mismatch ? "notice" : "field-hint"));
    }
    if (importLocation !== "setup" && workspace.subjects.length) card.append(subjectDestination(subject));
    for (const unit of subject.units) card.append(renderDraftUnit(unit, subject));
    card.append(action("Add unit to preview", () => {
      subject.units.push({ name: "", topics: [], include: true });
      renderImportDrafts();
      const units = importDrafts.children[index].querySelectorAll('input[name="unitName"]');
      units[units.length - 1].focus();
    }));
    importDrafts.append(card);
  }
  unassignedUnits = [];
  unassignedDestination.replaceChildren(new Option("Choose a section", ""));
  for (const [index, subject] of draftSubjects.entries()) {
    for (const unit of subject.units) {
      unassignedDestination.add(new Option(
        `${subject.name || `Subject ${index + 1}`} / ${importSectionName(unit, subject.type) || "Untitled section"}`,
        String(unassignedUnits.length),
      ));
      unassignedUnits.push(unit);
    }
  }
}

function showPreview(sources, errors = []) {
  const { subjects, warnings, unassigned } = parseSyllabus(sources);
  draftSubjects = subjects;
  const units = subjects.flatMap((subject) => subject.units);
  const counts = subjects.filter((subject) => subject.name || subject.code).length;
  const allWarnings = [...errors, ...sources.flatMap((source) => source.warnings || []), ...warnings];
  const experiments = subjects.filter((subject) => subject.type === "practical")
    .reduce((total, subject) => total + subject.units.length, 0);
  importSummary.textContent = `Detected: ${quantity(counts, "subject")}, ${quantity(units.length - experiments, "unit")}, ${quantity(experiments, "experiment")}, ${quantity(units.flatMap((unit) => unit.topics).length, "topic")}, ${quantity(allWarnings.length, "warning")}.`;
  importWarnings.hidden = !allWarnings.length;
  importWarnings.open = allWarnings.length > 0;
  importWarnings.querySelector("ul").replaceChildren(...allWarnings.map((warning) => element("li", warning)));
  unassignedPanel.hidden = unassigned.length === 0;
  unassignedPanel.open = false;
  unassignedLines.value = unassigned.join("\n");
  sourcePane.textContent = sources.flatMap((source) => source.pages.map((page) =>
    `${source.name} · page ${page.number}\n${page.text || "(No selectable text)"}`)).join("\n\n");
  importControls.querySelector("summary").hidden = false;
  importControls.open = false;
  importDialog.scrollTop = 0;
  importReview.hidden = false;
  showImportError("");
  renderImportDrafts();
}

async function readImportFiles(files) {
  if (!files.length) return;
  const run = ++importRun;
  importReview.hidden = true;
  importStatus.textContent = "Extracting text…";
  importFiles.value = "";
  const { sources, errors } = await readDocuments(files, false, () => run === importRun);
  if (run !== importRun) return;
  if (sources.length) showPreview(sources, errors);
  importStatus.textContent = sources.length ? "Review the draft before importing." : errors.join(" ") || "Import cancelled.";
}

function openImport(location) {
  importLocation = location;
  importControls.open = true;
  importControls.querySelector("summary").hidden = true;
  importFiles.value = "";
  textInput.value = "";
  importStatus.textContent = "";
  importReview.hidden = true;
  document.querySelector("#text-fallback").open = false;
  draftSubjects = [];
  importDialog.showModal();
}

function closeImport() {
  if (scanDialog.open) closeScan(false);
  importRun += 1;
  importDialog.close();
  draftSubjects = [];
  sourcePane.textContent = "";
  importDrafts.replaceChildren();
}

function updateSetupImport() {
  const summary = document.querySelector("#setup-import-summary");
  summary.textContent = `${quantity(setupImports.length, "syllabus section")} staged. Create the workspace to save the import.`;
  summary.hidden = setupImports.length === 0;
  document.querySelector("#clear-setup-import").hidden = summary.hidden;
}

function clearSetupImport() {
  setupImports = [];
  updateSetupImport();
}

for (const button of document.querySelectorAll("[data-import-syllabus]")) {
  button.addEventListener("click", () => openImport(button.dataset.importSyllabus));
}
document.querySelector("#close-import").addEventListener("click", closeImport);
importDialog.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    closeImport();
  }
});
document.querySelector("#syllabus-camera").onclick = () => cameraInput(readImportFiles);
importFiles.addEventListener("change", () => readImportFiles([...importFiles.files]));
document.querySelector("#parse-text").addEventListener("click", () => {
  if (!textInput.value.trim()) {
    importStatus.textContent = "Paste some syllabus text to preview it.";
    return;
  }
  importRun += 1;
  importStatus.textContent = "Review the draft before importing.";
  showPreview([{ name: "Pasted text", pages: [{ number: 1, text: textInput.value }] }]);
});
document.querySelector("#add-import-subject").addEventListener("click", () => {
  draftSubjects.push(newImportSubject());
  renderImportDrafts();
  importDrafts.lastElementChild.querySelector('input[name="subjectName"]').focus();
});
document.querySelector("#clear-setup-import").addEventListener("click", clearSetupImport);
document.querySelector("#assign-import-lines").addEventListener("click", () => {
  const lines = getLines(unassignedLines.value);
  if (!unassignedDestination.value || !lines.length) {
    showImportError("Enter the lines to keep and choose a destination section.");
    return;
  }
  unassignedUnits[Number(unassignedDestination.value)].topics.push(...lines);
  unassignedLines.value = "";
  showImportError("");
  renderImportDrafts();
  importStatus.textContent = "The edited lines were added to the preview. Nothing has been saved.";
});

confirmImport.addEventListener("click", () => {
  const included = draftSubjects.filter((subject) => subject.include);
  if (!included.length) {
    showImportError("Include at least one subject to import.");
    return;
  }
  if ([...importDrafts.querySelectorAll('input[type="number"]')].some((input) => !input.validity.valid)) {
    showImportError("Use positive whole section numbers and non-negative durations, or leave those fields blank.");
    return;
  }

  let result;
  try {
    result = importLocation === "setup"
      ? mergeSyllabus([], [...setupImports, ...included])
      : mergeSyllabus(workspace.subjects, included);
  } catch (error) {
    showImportError(error.message);
    return;
  }

  if (importLocation === "setup") {
    setupImports.push(...included);
    updateSetupImport();
  } else {
    workspace.subjects = result.subjects;
    const description = `Imported ${quantity(result.addedSubjects, "new subject")}, ${quantity(result.addedUnits, "section")} and ${quantity(result.addedTopics, "topic")}. ${quantity(result.skippedTopics, "duplicate topic")} skipped.`;
    const receipt = importLocation === "practicals" ? "#practical-import-result" : "#subject-import-result";
    document.querySelector(receipt).textContent = saveWorkspace(description, null, false);
  }
  closeImport();
});
