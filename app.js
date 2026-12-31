const appVersion = "1.0.0";
for (const label of document.querySelectorAll("[data-version]")) label.textContent = appVersion;
const views = [...document.querySelectorAll("main > section")];
const navigation = document.querySelector(".site-nav");
const menuToggle = document.getElementById("menu-toggle");
function toggleMenu(open) {
  menuToggle.setAttribute("aria-expanded", String(open));
  navigation.classList.toggle("expanded", open);
}
menuToggle.onclick = () => toggleMenu(!navigation.classList.contains("expanded"));
navigation.onclick = () => toggleMenu(false);
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && navigation.classList.contains("expanded")) {
    toggleMenu(false);
    menuToggle.focus();
  }
});
const navLinks = navigation.querySelectorAll("a");
const setupForm = document.querySelector("#setup-form");
const settingsForm = document.querySelector("#settings-form");
const storageMessage = document.querySelector("#storage-message");
const appStatus = document.querySelector("#app-status");
let statusTimer;
new MutationObserver(() => {
  clearTimeout(statusTimer);
  if (appStatus.textContent) statusTimer = setTimeout(() => { appStatus.textContent = ""; }, 2800);
}).observe(appStatus, { childList: true });
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeZone: "UTC" });

let saved = loadWorkspace();
let workspace = saved.data;
let demoMode = false;

function element(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function action(label, onClick, className = "button") {
  const button = element("button", label, className);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

function template(id) {
  return document.getElementById(id).content.cloneNode(true);
}

function showStorageMessage(message) {
  storageMessage.textContent = message;
  storageMessage.hidden = !message;
}

function persistWorkspace(message) {
  if (!demoMode) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(workspace));
      saved = { data: workspace, message: "" };
      showStorageMessage("");
    } catch {
      showStorageMessage("Changes are active on this page, but could not be saved. They may be lost on refresh.");
      message = "Changes applied, but not saved to browser storage.";
    }
  }

  return message;
}

function saveWorkspace(message, focusId, announce = true, replan = true) {
  prunePaperLinks(workspace);
  if (replan) refreshRoadmap(workspace.studyPlan);
  message = persistWorkspace(message);
  renderWorkspace();
  appStatus.textContent = announce ? message : "";
  if (focusId) document.getElementById(focusId)?.focus();
  return message;
}

function showView(moveFocus = false) {
  // Hash navigation keeps direct links and browser Back/Forward working.
  const practicals = window.location.hash === "#practicals";
  const backup = window.location.hash === "#backup" && workspace && !demoMode;
  const requested = practicals ? "subjects" : backup ? "settings" : window.location.hash.slice(1);
  document.querySelector("#theory-panel").hidden = practicals;
  document.querySelector("#practicals").hidden = !practicals;
  for (const tab of document.querySelectorAll(".subject-tabs a")) {
    if (tab.hash === (practicals ? "#practicals" : "#subjects")) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  }
  const active = workspace
    ? views.find((view) => view.id === requested && view.id !== "setup") || document.querySelector("#dashboard")
    : document.querySelector(requested === "help" ? "#help" : "#setup");

  for (const view of views) view.hidden = view !== active;
  navigation.hidden = menuToggle.hidden = !workspace;
  document.getElementById("help-setup").hidden = Boolean(workspace);
  document.getElementById("help-backup").hidden = !workspace || demoMode;
  toggleMenu(false);
  document.getElementById("current-date").textContent = new Date().toLocaleDateString("en-GB",
    { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  document.querySelector("#workspace-heading").hidden = !workspace;

  for (const link of navLinks) {
    if (link.hash === `#${active.id}`) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  if (["study", "dashboard"].includes(active.id) && studyClockExpired(workspace, workspace.studyPlan)) {
    refreshRoadmap(workspace.studyPlan);
    persistWorkspace("");
  }
  if (active.id === "study") renderStudy();
  if (active.id === "dashboard") renderOverview();
  if (active.id === "must-do") renderBank();
  const heading = active.querySelector("h1");
  document.title = `${heading.textContent} | PrepTrack`;
  if (backup && moveFocus) {
    document.getElementById("download-workspace").focus();
  } else if (moveFocus) {
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function goToView(id) {
  if (window.location.hash === `#${id}`) showView(true);
  else window.location.hash = id;
}

function fillProgress(block, progress, label) {
  const bar = block.querySelector("progress");
  bar.hidden = progress.total === 0;
  if (!bar.hidden) bar.value = progress.percentage;
  bar.setAttribute("aria-label", label);
  block.querySelector(".percentage").textContent = bar.hidden ? "" : `${progress.percentage}%`;
  block.querySelector(".unit-count").textContent = bar.hidden
    ? "No topics yet"
    : `${progress.completed} of ${progress.total} topics complete`;
}

function progressBlock(units, label, shortLabel = label) {
  const block = template("progress-template");
  block.querySelector(".progress-heading span").textContent = shortLabel;
  fillProgress(block, getProgress(units), label);
  return block;
}

function fillTime(time, date, start) {
  time.hidden = date === null;
  if (date !== null) {
    time.dateTime = date;
    time.textContent = dateFormat.format(new Date(date)) + (start ? " · " + start : "");
  }
}

function renderExamStats(container, exam, progress) {
  const stats = template("exam-stats-template");
  const date = workspace.exams[exam.key].startDate;
  stats.querySelector(".countdown-label").textContent = getCountdown(date);
  fillTime(stats.querySelector("time"), date, workspace.exams[exam.key].startTime);
  stats.querySelector(".exam-date").hidden = date === null;
  fillProgress(stats, progress, `${exam.name} theory syllabus progress`);
  container.replaceChildren(stats);
}

function emptyState(text) {
  return element("p", text, "surface empty-state");
}

function subjectLabel(subject) {
  return subject.code ? `${subject.name} · ${subject.code}` : subject.name;
}

function renderDashboardSubjects() {
  const container = document.querySelector("#dashboard-subjects");
  if (workspace.subjects.length === 0) {
    container.replaceChildren(emptyState("No subjects yet. Add theory subjects in Subjects or lab subjects in Practicals."));
    return;
  }
  const list = element("ul", "", "surface subject-list");
  list.setAttribute("role", "list");
  for (const subject of workspace.subjects) {
    const row = element("li", "", "subject-row");
    const category = subject.type === "theory" ? "Theory" : "Practical";
    const progress = getProgress(subject.units);
    const status = progress.total === 0 ? "No topics yet" : `${progress.percentage}% complete`;
    row.append(element("strong", subjectLabel(subject)), element("span", `${category} · ${status}`, "unit-count"));
    list.append(row);
  }
  container.replaceChildren(list);
}

function renderTopic(topic, subject, unit, context) {
  const row = element("li", "", "topic-row");
  const label = element("label", "", "topic-label");
  const checkbox = element("input");
  checkbox.type = "checkbox";
  checkbox.id = `${context}-topic-${topic.id}`;
  checkbox.checked = topic.complete;
  checkbox.addEventListener("change", () => {
    // The editor and both exam panels use the same topic object.
    topic.complete = checkbox.checked;
    saveWorkspace(topic.complete ? "Topic marked complete." : "Topic marked pending.", checkbox.id);
  });

  label.append(checkbox, element("span", topic.name));
  row.append(label);
  const indicators = renderTopicPaperIndicators(subject, topic, context);
  if (indicators.childElementCount) row.append(indicators);

  if (context === "manage") {
    const controls = element("div", "", "row-actions");
    controls.append(
      action("Edit topic and aliases", () => editTopic(unit, topic), "link-button"),
      action("Split topic", () => splitTopic(unit, topic), "link-button"),
      action("Remove topic", () => {
        if (!window.confirm(`Remove “${topic.name}”, its completion status, and any paper links to it? Questions will be kept.`)) return;
        unit.topics = unit.topics.filter((item) => item !== topic);
        saveWorkspace("Topic removed.", `manage-unit-${unit.id}`);
      }, "link-button danger"),
    );
    const menu = element("details", "", "topic-edit");
    const title = element("summary", "Edit");
    title.setAttribute("aria-label", "Edit " + topic.name);
    menu.append(title, controls);
    row.append(menu);
  }

  return row;
}

function renderUnit(subject, unit, context, openUnits) {
  const details = element("details", "", "unit-block");
  const title = element("summary", unit.name);
  title.id = `${context}-unit-${unit.id}`;
  details.dataset.unit = title.id;
  details.open = openUnits.has(title.id);
  const block = element("div", "", "unit-content");

  const progress = getProgress([unit]);
  title.append(element("span", progress.total ? ` · ${progress.percentage}%` : " · No topics yet", "field-hint"));
  if (unit.teachingHours != null) block.append(element("p", `${unit.teachingHours} teaching hours`, "field-hint"));


  if (unit.topics.length) {
    const list = element("ul", "", "topic-list");
    list.setAttribute("role", "list");
    for (const topic of unit.topics) list.append(renderTopic(topic, subject, unit, context));
    block.append(list);
  }

  if (context === "manage") {
    const controls = element("div", "", "row-actions unit-actions");
    controls.append(
      action("Add topic", () => editTopic(unit)),
      action("Add topics in bulk", () => bulkTopics(unit)),
      action("Rename unit", () => editUnit(subject, unit), "link-button"),
      action("Remove unit", () => {
        if (!window.confirm(`Remove “${unit.name}”, its topics, and their exam scope and paper links? Questions will be kept.`)) return;
        subject.units = subject.units.filter((item) => item !== unit);
        pruneExamScopes(subject);
        saveWorkspace("Unit removed.", `manage-subject-${subject.id}`);
      }, "link-button danger"),
    );
    block.append(controls);
  }

  details.append(title, block);
  return details;
}

function renderSubject(subject, exam, openSubjects, openUnits) {
  const fragment = template("subject-template");
  const context = exam ? exam.id : "manage";
  const units = exam ? getExamUnits(subject, exam) : subject.units;
  const subjectId = `${context}-subject-${subject.id}`;
  const details = fragment.querySelector("details");
  details.dataset.subject = subjectId;
  details.open = openSubjects.has(subjectId);
  details.querySelector("summary").id = subjectId;
  details.querySelector(".subject-name").textContent = subjectLabel(subject);

  const progress = getProgress(units);
  const summary = details.querySelector(".unit-count");
  const percentage = progress.total === 0 ? "No topics yet" : `${progress.percentage}%`;
  const isPracticalExam = subject.type === "practical" && exam;
  summary.textContent = [quantity(units.length, subject.type === "practical" ? "experiment" : "unit"), percentage].join(" · ");
  if (isPracticalExam) summary.prepend("Practical · ");
  if (!exam) {
    const dates = exams.filter(e => subject.exams[e.key].paperDate).map(e => e.name + " " +
      new Date(subject.exams[e.key].paperDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }));
    if (dates.length) summary.append(" · " + dates.join(" · "));
  }
  if (progress.total) details.querySelector("summary").style.setProperty("--done", progress.percentage + "%");

  const content = details.querySelector(".subject-content");
  const controls = element("div", "", "row-actions");
  if (exam) {
    const settings = subject.exams[exam.key];
    if (settings.paperDate) summary.textContent += " · " + getCountdown(settings.paperDate);
    const scope = settings.includedUnitIds === null
      ? `Default: first ${exam.unitLimit} units`
      : "Custom scope";
    const dateLabel = element("p", `Paper: ${getCountdown(settings.paperDate)}`, "paper-date");
    if (settings.paperDate !== null) {
      const time = element("time");
      fillTime(time, settings.paperDate, settings.startTime);
      dateLabel.append(" · ", time);
    }
    content.append(dateLabel, element("p", `${scope} · ${units.length} included`, "field-hint"));
    controls.append(action("Edit paper date and scope", () => editExamSubject(subject, exam)));
  } else {
    controls.append(
      action("Edit subject", () => editSubject(subject.type, subject)),
      action("Add unit", () => editUnit(subject)),
      action("Add units in bulk", () => bulkUnits(subject)),
      action("Delete subject", () => {
        const hasPapers = (workspace.papers || []).some((paper) => paper.subjectId === subject.id);
        const papers = hasPapers ? " This will also delete the previous papers saved for this subject." : "";
        if (!window.confirm(`Delete “${subject.name}” and all its syllabus, progress, and paper dates?${papers}`)) return;
        workspace.subjects = workspace.subjects.filter((item) => item !== subject);
        saveWorkspace("Subject deleted.");
        document.querySelector(`[data-add-subject="${subject.type}"]`).focus();
      }, "link-button danger"),
    );
  }

  if (subject.teachingHours != null) content.append(element("p", `${subject.teachingHours} teaching hours`, "field-hint"));
  content.append(progressBlock(units, `${subject.name} progress`, "Subject progress"), controls);
  for (const unit of units) content.append(renderUnit(subject, unit, context, openUnits));
  if (units.length === 0) {
    content.append(element("p", exam ? "No units in this exam scope." : "No units yet.", "field-hint"));
  }
  return fragment;
}

function renderSubjectList(container, subjects, exam, openSubjects, openUnits, emptyMessage) {
  if (subjects.length === 0) {
    container.replaceChildren(emptyState(emptyMessage));
    return;
  }

  const list = element("div", "", "surface");
  for (const subject of subjects) list.append(renderSubject(subject, exam, openSubjects, openUnits));
  container.replaceChildren(list);
}

function renderExam(exam, openSubjects, openUnits) {
  const units = workspace.subjects.filter((subject) => subject.type === "theory")
    .flatMap((subject) => getExamUnits(subject, exam));
  const progress = getProgress(units);
  const panel = document.getElementById(exam.id);
  renderExamStats(panel.querySelector(".exam-stats"), exam, progress);
  renderSubjectList(panel.querySelector(".syllabus-list"), workspace.subjects, exam, openSubjects, openUnits,
    "No subjects yet. Add theory or practical subjects before configuring paper dates and scope.");
}

function renderWorkspace() {
  if (!workspace) return;
  paperAnalysisCache.clear();
  const openSubjects = new Set(
    [...document.querySelectorAll("details[data-subject][open]")].map((details) => details.dataset.subject),
  );
  const openUnits = new Set(
    [...document.querySelectorAll("details[data-unit][open]")].map((details) => details.dataset.unit),
  );

  const { student } = workspace;
  document.querySelector("#workspace-details").textContent =
    `${student.programme} / Semester ${student.semester}`;
  document.querySelector("#dashboard-session").textContent = student.name
    ? `${student.name} · ${student.academicSession}`
    : student.academicSession;
  document.querySelector("#demo-banner").hidden = !demoMode;
  document.querySelector(".reset-panel").hidden = demoMode;
  document.querySelector("#download-workspace").hidden = demoMode;
  const emptyTheory = workspace.subjects.filter((subject) =>
    subject.type === "theory" && getProgress(subject.units).total === 0);
  const warning = document.querySelector("#syllabus-warning");
  warning.hidden = emptyTheory.length === 0;
  warning.textContent = `No syllabus topics configured: ${emptyTheory.map((subject) => subject.name).join(", ")}.`;
  fillAcademicForm(settingsForm, workspace);
  renderDashboardSubjects();
  for (const exam of exams) renderExam(exam, openSubjects, openUnits);
  renderSubjectList(document.querySelector("#semester-subjects"),
    workspace.subjects.filter((subject) => subject.type === "theory"),
    null, openSubjects, openUnits, "No theory subjects yet. Add a subject to start building your syllabus.");
  renderSubjectList(document.querySelector("#practical-subjects"),
    workspace.subjects.filter((subject) => subject.type === "practical"),
    null, openSubjects, openUnits, "No practical subjects yet. Add a practical to organise its units and topics.");
  renderPaperView();
}

for (const form of [setupForm, settingsForm]) {
  form.querySelector(".academic-fields").append(template("academic-template"));
}

setupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const details = readAcademicForm(setupForm);
  if (!details) return;
  const fields = new FormData(setupForm);
  let subjects = [];
  for (const type of ["theory", "practical"]) {
    const names = parseSubjectLines(fields.get(type));
    if (names.some((subject) => !subject.name)) {
      showFormError(setupForm, "Each subject line needs a name before the optional code.");
      return;
    }
    for (const { name, code } of names) subjects.push(makeSubject(name, code, type));
  }

  try {
    if (setupImports.length) subjects = mergeSyllabus(subjects, setupImports).subjects;
  } catch (error) {
    showFormError(setupForm, error.message);
    return;
  }
  if (saved.unreadable && !window.confirm("Replace the unreadable saved workspace with this new workspace?")) return;
  workspace = makeWorkspace(details.student, details.examDates, subjects);
  for (const { key } of exams) workspace.exams[key].startTime = details.times[key];
  saveWorkspace("Workspace created.");
  setupForm.reset();
  clearSetupImport();
  goToView("dashboard");
});

settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const details = readAcademicForm(settingsForm);
  if (!details) return;
  workspace.student = details.student;
  for (const { key } of exams) Object.assign(workspace.exams[key], { startDate: details.examDates[key], startTime: details.times[key] });
  document.querySelector("#settings-status").textContent =
    saveWorkspace(demoMode ? "Demo settings updated." : "Settings updated.");
  settingsForm.querySelector("button").focus();
});

function resetWorkspace() {
  if (!window.confirm("Reset this workspace? All academic details, subjects, dates, and progress will be deleted.")) return;
  try {
    localStorage.removeItem(storageKey);
  } catch {
    showStorageMessage("The workspace could not be reset because browser storage is unavailable.");
    return;
  }
  saved = { data: null, message: "" };
  workspace = null;
  setupForm.reset();
  clearSetupImport();
  showStorageMessage("");
  goToView("setup");
}

document.querySelector("#reset-workspace").addEventListener("click", resetWorkspace);

document.querySelector("#download-workspace").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(workspace, null, 2)], { type: "application/json" }));
  const link = element("a");
  link.href = url;
  link.download = "preptrack-workspace.json";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

const workspaceFile = document.querySelector("#workspace-file");
document.querySelector("#restore-workspace").addEventListener("click", () => workspaceFile.click());
workspaceFile.addEventListener("change", async () => {
  const file = workspaceFile.files[0];
  workspaceFile.value = "";
  if (!file || workspace) return;
  let backup;
  try {
    backup = JSON.parse(await file.text());
    if (!isValidWorkspace(backup)) throw new Error("Invalid backup");
  } catch {
    showFormError(setupForm, "This file is not a valid PrepTrack workspace backup.");
    return;
  }
  if (workspace || !window.confirm("Restore this workspace backup instead of creating a new semester?")) return;
  backup.subjects.forEach(pruneExamScopes);
  prunePaperLinks(backup);
  workspace = backup;
  saveWorkspace("Workspace backup restored.", null, true, false);
  setupForm.reset();
  clearSetupImport();
  goToView("dashboard");
});

document.querySelector("#open-demo").addEventListener("click", () => {
  demoMode = true;
  workspace = makeDemoWorkspace();
  showStorageMessage("");
  renderWorkspace();
  goToView("dashboard");
});

document.querySelector("#exit-demo").addEventListener("click", () => {
  demoMode = false;
  saved = loadWorkspace();
  workspace = saved.data;
  showStorageMessage(saved.message);
  renderWorkspace();
  goToView(workspace ? "dashboard" : "setup");
});

for (const button of document.querySelectorAll("[data-add-subject]")) {
  button.addEventListener("click", () => editSubject(button.dataset.addSubject));
}
for (const button of document.querySelectorAll("[data-bulk-subject]")) {
  button.addEventListener("click", () => bulkSubjects(button.dataset.bulkSubject));
}

window.addEventListener("hashchange", () => {
  if (editor.open) editor.close();
  if (importDialog.open) closeImport();
  closePaperDialogs();
  document.querySelector("#settings-status").textContent = "";
  showView(true);
});
window.addEventListener("storage", (event) => {
  if (demoMode || (event.key !== storageKey && event.key !== null)) return;
  if (editor.open) editor.close();
  if (importDialog.open) closeImport();
  closePaperDialogs();
  saved = loadWorkspace();
  workspace = saved.data;
  showStorageMessage(saved.message);
  renderWorkspace();
  showView();
});
document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  document.querySelector("#main-content").focus();
});

showStorageMessage(saved.message);
renderWorkspace();
showView();
