"use strict";

const bankSubject = document.querySelector("#bank-subject");
const bankExam = document.querySelector("#bank-exam");
const bankMode = document.querySelector("#bank-mode");
const bankFilters = document.querySelector("#bank-filters");
const bankToggle = document.querySelector("#bank-toggle");
bankToggle.addEventListener("click", () => {
  bankToggle.setAttribute("aria-expanded", String(bankToggle.getAttribute("aria-expanded") !== "true"));
});
const bankResults = document.querySelector("#bank-results");

function bankOptions(select, choices, preferred = select.value) {
  select.replaceChildren(...choices.map(([value, name]) => new Option(name, value)));
  if (choices.some(([value]) => value === preferred)) select.value = preferred;
}

function bankSelection() {
  return workspace.subjects.find(subject => subject.id === bankSubject.value);
}

function renderBank(reset = false) {
  const papers = workspace.papers || [];
  const subjects = workspace.subjects.filter(s => s.type === "theory" || papers.some(p => p.subjectId === s.id));
  const initial = papers.find(p => subjects.some(s => s.id === p.subjectId));
  if (!bankSubject.value && initial) bankExam.value = initial.examKey;
  bankOptions(bankSubject, subjects.map(s => [s.id, subjectLabel(s)]), bankSubject.value || initial?.subjectId);
  bankSubject.disabled = !subjects.length;
  const subject = bankSelection();
  const bank = subject ? buildQuestionBank(workspace, subject, bankExam.value) : { papers: [], groups: [] };
  const years = [...new Set(bank.papers.map(p => p.year))].sort().reverse();
  const marks = [...new Set(bank.papers.flatMap(p => p.questions.map(q => q.marks)))];
  marks.sort((a, b) => (b ?? -1) - (a ?? -1));
  const choices = {
    unit: [["", "All units"], ...(subject?.units || []).map(u => [u.id, u.name]), ["unlinked", "Unassigned"]],
    kind: [["", "All types"], ["long", "Long answer"], ["mcq", "MCQ"], ["other", "Other"]],
    marks: [["", "All marks"], ...marks.map(m => [String(m), m === null ? "Unknown" : String(m)])],
    year: [["", "All years"], ...years.map(y => [y, y])],
    status: [["", "All statuses"], ["pending", "Pending"], ...preparationStatuses.map(s => [s, s])],
  };
  const filters = {};
  for (const [key, options] of Object.entries(choices)) {
    const select = document.querySelector("#bank-" + key);
    bankOptions(select, options, reset ? "" : select.value);
    filters[key] = select.value;
  }
  const { groups } = bank;
  const visible = groups.filter(group => bankMatches(group, filters));
  const print = document.getElementById("print-bank");
  print.hidden = !visible.length;
  print.onclick = () => printQuestions(subject, bankExam.value, visible, bankMode.value);
  const totals = preparationTotals(groups);
  const summary = document.querySelector("#bank-summary");
  summary.hidden = bankToggle.hidden = bankFilters.hidden = !groups.length;
  const active = Object.values(filters).filter(Boolean).length;
  bankToggle.textContent = active ? "Filters (" + active + ")" : "Filters";
  summary.replaceChildren();
  for (const [label, value] of [["Questions", totals.total], ["Prepared", totals.prepared],
    ["Pending", totals.pending], ["Needs Revision", totals.revision], ["Preparation", totals.percent + "%"]]) {
    const cell = element("div");
    cell.append(element("span", label), element("strong", value));
    summary.append(cell);
  }
  const bar = element("progress");
  bar.max = 100;
  bar.value = totals.percent;
  bar.setAttribute("aria-label", "Question preparation");
  summary.append(bar);
  const sample = document.querySelector("#bank-sample");
  sample.textContent = !bank.papers.length ? "" : bank.papers.length === 1
    ? "Only one paper. There is not enough evidence of repetition across exams."
    : "Paper counts show past appearances. Pending includes revision.";
  document.querySelector("#bank-count").textContent = groups.length
    ? `Showing ${visible.length} of ${groups.length} questions · Totals cover the whole exam` : "";
  bankResults.replaceChildren();
  if (!groups.length) {
    const empty = emptyState("No papers for this selection. Choose another exam or ");
    const link = element("a", "add a previous paper");
    link.href = "#papers";
    link.addEventListener("click", selectBankPapers);
    empty.append(link, ".");
    bankResults.append(empty);
  } else if (!visible.length) {
    bankResults.append(emptyState("No questions match these filters."));
  } else if (bankMode.value === "unit") {
    const units = [...subject.units, { id: "unlinked", name: "Unassigned" }];
    for (const unit of units) {
      if (filters.unit && filters.unit !== unit.id) continue;
      const rows = visible.filter(g => bankMatches(g, { ...filters, unit: unit.id }));
      if (!rows.length) continue;
      const progress = preparationTotals(rows);
      bankResults.append(element("h2", `${unit.name} · ${progress.prepared}/${progress.total} prepared`));
      for (const group of rows) bankResults.append(bankRow(group, groups, unit.id));
    }
  } else {
    for (const group of visible) bankResults.append(bankRow(group, groups, "priority"));
  }
  renderPreparationArchive();
}

function renderPreparationArchive() {
  const archive = document.querySelector("#bank-archive");
  const records = archivedPreparation(workspace);
  archive.hidden = !records.length;
  const body = archive.querySelector("div");
  body.replaceChildren();
  for (const record of records) {
    const source = record.subjectName + " · " + examLabel(record.examKey) + " · " + record.status;
    body.append(element("h3", source), element("p", record.title));
    if (record.minutes) body.append(element("p", record.minutes + " min"));
    if (record.notes) body.append(element("p", "Notes: " + record.notes));
    if (record.outline) body.append(element("p", "Outline: " + record.outline));
  }
}

// Updating preparation never changes syllabus completion or paper links.
function refreshBank(message, focusId) {
  refreshRoadmap(workspace.studyPlan, bankSubject.value, bankExam.value);
  appStatus.textContent = persistWorkspace(message);
  renderBank();
  (document.getElementById(focusId) || document.querySelector("#bank-count")).focus({ preventScroll: true });
}

function bankRow(group, groups, section) {
  const record = group.preparation;
  const key = "bank-" + section + "-" + group.ids[0];
  const row = element("article", "", "surface bank-row");
  const header = element("div", "", "bank-line");
  const check = element("input");
  check.type = "checkbox";
  check.id = key + "-check";
  check.checked = record.status === "Prepared";
  check.setAttribute("aria-label", "Mark prepared: " + record.title);
  const status = element("select");
  status.id = key + "-status";
  status.dataset.status = record.status;
  status.setAttribute("aria-label", "Preparation status for " + record.title);
  bankOptions(status, preparationStatuses.map(s => [s, s]), record.status);
  function setStatus(value, focus) {
    const expanded = details.open;
    record.status = value;
    storePreparation(workspace, record);
    refreshBank("Preparation updated.", focus);
    const updated = document.getElementById(focus);
    if (expanded && updated?.closest("article")) updated.closest("article").querySelector("details").open = true;
  }
  check.addEventListener("change", () => setStatus(check.checked ? "Prepared" : "Not Started", check.id));
  status.addEventListener("change", () => setStatus(status.value, status.id));
  const text = element("div");
  const units = bankSelection().units.filter(unit => group.units.has(unit.id)).map(unit => unit.name);
  const marks = [...new Set(group.entries.map(e => e.question.marks ?? "?"))].join("/");
  const years = [...new Set(group.entries.map(e => e.paper.year))].sort().reverse();
  const meta = [units.join(", ") || "Unassigned", marks + " marks", years.join(", ")];
  if (!group.scope) meta.push("Outside exam scope");
  if (group.long) meta.push("Long answer");
  else if (group.entries[0].kind === "mcq") meta.push("MCQ");
  text.append(element("h3", record.title), element("p", ["#" + group.rank, ...meta].join(" · "), "field-hint"));
  const frequency = element("strong", quantity(group.appearances, "paper"), "bank-frequency");
  frequency.title = quantity(group.appearances, "distinct paper");
  frequency.setAttribute("aria-label", frequency.title);
  header.append(check, text, frequency, status);
  const details = element("details");
  details.dataset.group = group.ids[0];
  details.append(element("summary", quantity(group.entries.length, "appearance") + " · Sources, notes and grouping"));
  // Only build controls and original variants for expanded rows.
  details.addEventListener("toggle", () => {
    if (details.open && details.children.length === 1) fillBankDetails(details, group, groups, key);
  });
  row.append(header, details);
  return row;
}

function fillBankDetails(details, group, groups, key) {
  const record = group.preparation;
  const fields = element("div", "", "bank-fields");
  for (const [name, label] of [["notes", "Personal notes"], ["outline", "Answer outline"], ["minutes", "Estimated minutes"]]) {
    const input = element(name === "minutes" ? "input" : "textarea");
    if (name === "minutes") {
      input.type = "number";
      input.min = "1";
      input.max = String(Number.MAX_SAFE_INTEGER);
    } else input.rows = 2;
    input.value = record[name] ?? "";
    input.dataset.prepField = name;
    input.addEventListener("input", () => {
      if (!input.validity.valid) return;
      record[name] = name === "minutes" ? (input.value ? Number(input.value) : null) : input.value;
      storePreparation(workspace, record);
      if (name === "minutes") refreshRoadmap(workspace.studyPlan, bankSubject.value, bankExam.value);
      persistWorkspace("");
      // The same group may appear under several units.
      for (const mirror of bankResults.querySelectorAll("[data-prep-field]")) {
        if (mirror !== input && mirror.dataset.prepField === name &&
            mirror.closest("details").dataset.group === group.ids[0]) mirror.value = input.value;
      }
    });
    input.addEventListener("change", () => input.reportValidity());
    fields.append(labelledImportField(label, input));
  }
  details.append(fields, element("p", "Notes and estimates save automatically. Use whole minutes.", "field-hint"));
  for (const { question, paper, links } of group.entries) {
    const source = element("div", "", "bank-source");
    source.append(element("strong", [paper.year, paper.academicSession, examLabel(paper.examKey),
      questionLabel(question), question.marks === null ? "Marks unknown" : question.marks + " marks"].join(" · ")));
    source.append(element("p", question.text));
    for (const line of [...(question.tasks || []), ...(question.options || [])]) source.append(element("p", line));
    const topics = links.map(({ unit, topic }) => unit.name + " · " + topic.name);
    source.append(element("p", topics.join(" / ") || "No topic linked", "field-hint"));
    source.append(action("View paper", () => openPaperView(paper), "link-button"));
    if (group.ids.length > 1) source.append(action("Split out", () => {
      if (!window.confirm("Separate this appearance? Both questions will keep a copy of the preparation details.")) return;
      splitPreparation(workspace, group, question.id);
      refreshBank("Appearance separated.", key + "-check");
    }, "link-button"));
    details.append(source);
  }
  if (groups.length < 2) return;
  const merge = element("div", "", "bank-merge");
  const target = element("select");
  target.add(new Option("Choose another question", ""));
  for (const other of groups) {
    if (group !== other) target.add(new Option("#" + other.rank + " " + other.preparation.title, other.ids[0]));
  }
  const button = action("Merge questions", () => {
    const other = groups.find(item => item.ids[0] === target.value);
    if (!other || !window.confirm("Prepare these together? All sources and notes stay available. Conflicting statuses become In Progress and the longer estimate is kept.")) return;
    mergePreparation(workspace, group, other, bankSelection(), bankExam.value);
    refreshBank("Questions merged.", key + "-check");
  });
  button.disabled = true;
  target.addEventListener("change", () => { button.disabled = !target.value; });
  merge.append(labelledImportField("Merge with", target), button);
  details.append(merge);
}

function selectBankPapers() {
  if (bankSubject.value) paperSubject.value = bankSubject.value;
  paperExam.value = bankExam.value;
  renderPaperView();
}

document.querySelector("#bank-papers").addEventListener("click", selectBankPapers);
for (const control of [bankSubject, bankExam]) control.addEventListener("change", () => renderBank(true));
for (const control of [bankFilters, bankMode]) control.addEventListener("change", () => renderBank());
document.querySelector("#bank-clear").addEventListener("click", () => renderBank(true));
