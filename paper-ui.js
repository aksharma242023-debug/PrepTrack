"use strict";

const paperSubject = document.querySelector("#paper-subject");
const paperExam = document.querySelector("#paper-exam");
const paperEditor = document.querySelector("#paper-editor");
const paperDetail = document.querySelector("#paper-topic-detail");
const paperFiles = document.querySelector("#paper-files");
const paperDraftList = document.querySelector("#paper-drafts");
const paperSaveButton = document.querySelector("#save-papers");
const paperStatus = document.querySelector("#paper-input-status");
const paperWarnings = document.querySelector("#paper-input-warnings");
const paperAnalysisCache = new Map();
let paperDrafts = [];
let paperEditorSubject = null;
let paperEditorIndex = [];
let paperEditorExam = "";
let paperFileRun = 0;
let replacementPaper = null;
let pendingPaperDrafts = false;
let paperEditorFocus = null;

function offeredMarksLabel(paper) {
  const { offered, known } = paperMarks(paper);
  const total = known === paper.questions.length && known > 0
    ? `${offered} offered marks`
    : known ? `At least ${offered} offered marks (${quantity(known, "marked question")})` : "Offered marks not stated";
  const maximum = paper.maximumMarks == null ? "Maximum attemptable marks not stated" :
    `${paper.maximumMarks} maximum attemptable marks`;
  return `${total} · ${maximum}`;
}

function examLabel(key) {
  return exams.find((exam) => exam.key === key).name;
}

function analysisFor(subject, key) {
  const cacheKey = `${subject.id}:${key}`;
  if (!paperAnalysisCache.has(cacheKey)) {
    paperAnalysisCache.set(cacheKey, analyzePapers(workspace.papers || [], subject, key));
  }
  return paperAnalysisCache.get(cacheKey);
}

function paperFrequency(result, count) {
  return `Appeared in ${result.appearances} of ${count} ${count === 1 ? "paper" : "papers"}${count ? ` — ${result.percentage}%` : ""}`;
}

function questionLabel(question) {
  const label = question.number ? `Question ${question.number}` : "Unnumbered question";
  return question.subpart ? `${label} (${question.subpart})` : label;
}

function questionMeta(question) {
  return [
    question.section, question.sourceUnit,
    question.requirement === "unknown" ? "Compulsory/optional not stated" : question.requirement,
    question.marks === null ? "Marks not stated" : quantity(question.marks, "mark"),
    question.bloom ? `Bloom level ${question.bloom}` : "",
  ].filter(Boolean).join(" · ");
}

function addPaperRow(list, title, detail, buttons = []) {
  const row = element("li", "", "subject-row");
  const copy = element("div");
  copy.append(element("strong", title), element("p", detail, "field-hint"));
  row.append(copy);
  if (buttons.length) {
    const controls = element("div", "", "row-actions");
    controls.append(...buttons);
    row.append(controls);
  }
  list.append(row);
}

function paperList() {
  const list = element("ul", "", "surface subject-list");
  list.setAttribute("role", "list");
  return list;
}

function renderPaperView() {
  const previous = paperSubject.value;
  const archived = new Set((workspace.papers || []).map((paper) => paper.subjectId));
  const subjects = workspace.subjects.filter((subject) => subject.type === "theory" || archived.has(subject.id));
  document.querySelector("#paper-workspace").hidden = !subjects.length;
  document.querySelector("#paper-empty").hidden = !!subjects.length;
  paperSubject.replaceChildren();
  if (!subjects.length) return;

  for (const subject of subjects) {
    const label = subject.type === "practical" ? `${subjectLabel(subject)} (archived practical)` : subjectLabel(subject);
    paperSubject.add(new Option(label, subject.id));
  }
  if (subjects.some((subject) => subject.id === previous)) paperSubject.value = previous;
  const subject = subjects.find((item) => item.id === paperSubject.value);
  const examKey = paperExam.value;
  const stats = analysisFor(subject, examKey);
  document.querySelector("#add-paper").disabled = subject.type !== "theory";
  renderPaperLibrary(stats);
  renderPaperAnalysis(stats);
}

function renderPaperLibrary(stats) {
  const container = document.querySelector("#paper-library");
  const summary = element("summary", `Manage Question Papers (${stats.paperCount})`);
  summary.id = "manage-papers-summary";
  container.replaceChildren(summary, element("p", "View and manage your previously uploaded examination papers.", "paper-section-description"));
  if (!stats.papers.length) {
    container.append(emptyState("No papers saved for this subject and examination."));
    return;
  }
  const list = paperList();
  const sorted = [...stats.papers].sort((a, b) => b.year.localeCompare(a.year));
  for (const paper of sorted) {
    const editKey = `edit-${paper.id}`;
    const reanalyseKey = `reanalyse-${paper.id}`;
    const replaceKey = `replace-${paper.id}`;
    addPaperRow(list, `${paper.year} · ${paper.academicSession}`,
      `${quantity(paper.questions.length, "question")} · ${offeredMarksLabel(paper)}`, [
      action("View paper", () => openPaperView(paper), "link-button"),
      paperAction("Edit paper", editKey, () => openPaperEditor(paper, null, false, editKey), "link-button"),
      paperAction("Reanalyse paper", reanalyseKey, () => {
        const subject = workspace.subjects.find((item) => item.id === paper.subjectId);
        reanalysePaper(paper, subject);
        saveWorkspace("Paper reanalysed. Confirmed and removed links were preserved.");
        focusPaperControl(reanalyseKey, "manage-papers-summary");
      }, "link-button"),
      paperAction("Replace paper", replaceKey, () => openPaperEditor(paper, null, true, replaceKey), "link-button"),
      action("Delete paper", () => {
        if (!window.confirm(`Delete the ${paper.year} paper for ${paper.academicSession} and all its question links?`)) return;
        workspace.papers = workspace.papers.filter((item) => item.id !== paper.id);
        saveWorkspace("Paper deleted. Analysis updated.");
        focusPaperControl(null, "manage-papers-summary");
      }, "link-button danger"),
    ]);
  }
  container.append(list);
}

function paperAction(label, key, handler, className) {
  const button = action(label, handler, className);
  button.dataset.paperFocus = key;
  return button;
}

function focusPaperControl(key, fallback) {
  const control = key && document.querySelector(`[data-paper-focus="${CSS.escape(key)}"]`);
  (control || document.getElementById(fallback))?.focus({ preventScroll: true });
}

function paperFrequencyButton(subject, examKey, result, count, includeExam = false) {
  const label = `${includeExam ? `${examLabel(examKey)}: ` : ""}${paperFrequency(result, count)}`;
  return action(label, () => openTopicPaperDetail(subject, examKey, result.topic.id), "link-button paper-frequency");
}

function makePaperDetails(title, content) {
  const details = element("details", "", "surface paper-details");
  details.append(element("summary", title), content);
  return details;
}

function renderPaperAnalysis(stats) {
  const container = document.querySelector("#paper-analysis");
  const subject = workspace.subjects.find((item) => item.id === paperSubject.value);
  const scope = `${subject.id}:${paperExam.value}`;
  const openSections = new Set(container.dataset.paperScope === scope
    ? [...container.querySelectorAll("details[data-paper-section][open]")].map((item) => item.dataset.paperSection)
    : []);
  container.dataset.paperScope = scope;
  const dashboard = buildPaperDashboard(stats, subject, paperExam.value, openSections);
  const supplemental = element("div", "", "paper-supplemental");
  supplemental.append(verificationDetails(stats, openSections), unitMarksDetails(stats, openSections));
  container.replaceChildren(dashboard, supplemental);
}

function keepPaperSection(details, name, openSections) {
  details.dataset.paperSection = name;
  details.open = openSections.has(name);
  return details;
}

function questionVerificationList(entries, optional) {
  const list = paperList();
  for (const { question, paper, status } of entries.slice(0, 5)) {
    const title = question.text.length > 110 ? `${question.text.slice(0, 110)}…` : question.text;
    const label = optional ? "Automatically matched" : status === "uncertain" ? "Uncertain" : "Unmatched";
    const key = `verify-${question.id}`;
    addPaperRow(list, title, `${paper.year} · ${questionLabel(question)} · ${label}`, [
      paperAction("Review match", key, () => openPaperEditor(paper, question.id, false, key), "link-button"),
    ]);
  }
  if (entries.length > 5) {
    const more = action("Show next questions", () => {
      const next = questionVerificationList(entries.slice(5), optional);
      const initial = next.querySelector("button");
      item.replaceWith(...next.children);
      initial?.focus();
    }, "link-button");
    const item = element("li");
    item.append(more);
    list.append(item);
  }
  return list;
}

function verificationDetails(stats, openSections) {
  const needsReview = stats.review.filter(({ status }) => status === "uncertain" || status === "unmatched")
    .sort((a, b) => Number(a.status === "unmatched") - Number(b.status === "unmatched"));
  const optional = stats.review.filter(({ question }) => question.autoTopicIds?.length);
  const body = element("div");
  body.append(element("p", "Choose a topic for each question, or leave it unmatched.", "paper-section-description"));
  const summaryCounts = element("p", matchCountLabel(stats.matchCounts), "paper-verification-counts");
  body.append(summaryCounts);
  if (needsReview.length) body.append(questionVerificationList(needsReview, false));
  else body.append(element("p", stats.questionCount ? "No questions currently need review." : "Add a paper to check its topic matches.", "paper-section-description"));
  if (optional.length) {
    body.append(keepPaperSection(makePaperDetails(`Check automatic matches (${optional.length}, optional)`,
      questionVerificationList(optional, true)), "automatic-verification", openSections));
  }
  const suggestions = provisionalPaperDetails(stats);
  if (suggestions) body.append(keepPaperSection(suggestions, "candidate-totals", openSections));
  const verification = keepPaperSection(makePaperDetails("Questions Needing Your Help", body), "verification", openSections);
  const heading = verification.querySelector("summary");
  heading.id = "verify-questions-summary";
  if (needsReview.length) heading.append(element("span", `${needsReview.length} to review`, "paper-attention"));
  return verification;
}

function unitMarksDetails(stats, openSections) {
  const list = paperList();
  for (const unit of stats.units.values()) {
    const confirmed = stats.confirmed.units.get(unit.unit.id);
    const offered = unit.knownCount ? `${unit.marks} known offered marks` : "No known offered marks";
    const autoCount = unit.count - confirmed.count;
    const confirmedMarks = confirmed.knownCount ? `, ${confirmed.marks} known marks` : "";
    const automaticMarks = unit.knownCount > confirmed.knownCount ? `, ${unit.marks - confirmed.marks} known marks` : "";
    addPaperRow(list, unit.unit.name,
      `${quantity(unit.count, "linked question")} · ${offered} · Confirmed: ${confirmed.count}${confirmedMarks} · Automatic only: ${autoCount}${automaticMarks}`);
  }
  const body = element("div");
  body.append(element("p", "Explore the distribution of questions and offered marks across syllabus units.", "paper-section-description"));
  body.append(stats.units.size ? list : element("p", "No syllabus units yet.", "paper-section-description"));
  body.append(element("p", "Offered marks include optional questions and may exceed the maximum attemptable marks shown for each paper. A question linked to several units counts in each.", "field-hint paper-detail-note"));
  return keepPaperSection(makePaperDetails("Unit-wise Marks Breakdown", body), "unit-marks", openSections);
}

function matchCountLabel(counts) {
  return `${counts.automatic} automatically matched · ${counts.manual} manually confirmed · ${counts.uncertain} uncertain · ${counts.unmatched} unmatched`;
}

function provisionalPaperDetails(stats) {
  const topicList = paperList();
  for (const result of stats.provisional.topics.values()) {
    if (result.paperIds.size) addPaperRow(topicList, result.topic.name,
      `${result.unit.name} · Suggested in ${quantity(result.paperIds.size, "paper")} · ${quantity(result.entries.length, "question")}`);
  }
  if (!topicList.children.length) return null;
  const content = element("div");
  content.append(element("p", "Candidates may overlap; suggested frequencies and marks are not counted in the preliminary or confirmed totals.", "field-hint paper-detail-note"), topicList);
  const unitList = paperList();
  for (const unit of stats.provisional.units.values()) {
    if (unit.count) addPaperRow(unitList, unit.unit.name, `${quantity(unit.count, "possible question")} · ${unit.knownCount ? `${unit.marks} possible known marks` : "No known marks"}`);
  }
  content.append(unitList);
  return makePaperDetails("Suggested topic totals (not counted)", content);
}

function renderTopicPaperIndicators(subject, topic, context) {
  const keys = context === "manage" ? exams.map(({ key }) => key) : exams.filter(({ id }) => id === context).map(({ key }) => key);
  const indicators = element("div", "", "paper-indicators");
  if (subject.type !== "theory") return indicators;
  for (const key of keys) {
    const stats = analysisFor(subject, key);
    if (!stats.paperCount) continue;
    const result = stats.topics.get(topic.id);
    const indicator = element("span", "", "field-hint");
    const frequency = paperFrequencyButton(subject, key, result, stats.paperCount, context === "manage");
    frequency.title = frequency.textContent + " · " + quantity(result.confirmedAppearances, "confirmed paper");
    frequency.textContent = (context === "manage" ? examLabel(key) + " · " : "") +
      result.appearances + "/" + quantity(stats.paperCount, "paper") + " · " + result.priority;
    indicator.append(frequency);
    indicators.append(indicator);
  }
  return indicators;
}

function openTopicPaperDetail(subject, examKey, topicId) {
  const stats = analysisFor(subject, examKey);
  const match = stats.topics.get(topicId);
  document.querySelector("#paper-topic-title").textContent = `${match.topic.name} · ${examLabel(examKey)}`;
  const known = match.entries.filter(({ question }) => question.marks !== null).length;
  const marks = known ? `${boardKnownMarks(match)} known offered marks from ${quantity(known, "question")}` : "No known offered marks";
  document.querySelector("#paper-topic-frequency").textContent =
    `${paperFrequency(match, stats.paperCount)} · ${match.priority} · Confirmed in ${quantity(match.confirmedAppearances, "paper")} · ${marks}`;
  const area = document.querySelector("#paper-topic-questions");
  area.replaceChildren();
  if (match.entries.length) {
    const list = paperList();
    for (const { paper, question } of match.entries) {
      const status = question.topicIds.includes(topicId) ? "Manually confirmed" : "Automatically matched";
      addPaperRow(list, question.text, `${paper.year} · ${paper.academicSession} · ${questionLabel(question)} · ${questionMeta(question)} · ${status}`);
    }
    area.append(list);
  } else area.append(emptyState("No questions are linked to this topic for this examination."));
  paperDetail.showModal();
}

function openPaperView(paper) {
  document.querySelector("#paper-topic-title").textContent = `${paper.year} · ${paper.academicSession}`;
  document.querySelector("#paper-topic-frequency").textContent =
    `${quantity(paper.questions.length, "question")} · ${offeredMarksLabel(paper)}`;
  const area = document.querySelector("#paper-topic-questions");
  area.replaceChildren();
  const groups = new Map();
  for (const question of paper.questions) {
    if (!groups.has(question.number)) groups.set(question.number, paperList());
    const list = groups.get(question.number);
    addPaperRow(list, questionLabel(question), questionMeta(question));
    const copy = list.lastElementChild.firstElementChild;
    copy.append(element("p", question.text, "paper-view-question"));
    for (const lines of [question.options || [], question.tasks || []]) {
      if (!lines.length) continue;
      const items = element("ul");
      items.append(...lines.map((line) => element("li", line)));
      copy.append(items);
    }
  }
  for (const [number, list] of groups) {
    area.append(makePaperDetails(number ? `Question ${number}` : "Unnumbered questions", list));
  }
  paperDetail.showModal();
}

function showPaperError(message) {
  const error = document.querySelector("#paper-save-error");
  error.textContent = message;
  error.hidden = !message;
}

function newPaperDraft(name, raw, layout) {
  const parsed = raw ? parsePaperQuestions(raw, layout) : { questions: [newQuestion()], warnings: [], meta: {} };
  const record = {
    id: replacementPaper?.id || makeId(), subjectId: paperEditorSubject.id, examKey: paperEditorExam,
    year: parsed.meta.year || replacementPaper?.year || "",
    academicSession: parsed.meta.academicSession || replacementPaper?.academicSession || "",
    maximumMarks: parsed.meta.maximumMarks ?? null, questions: parsed.questions,
  };
  reanalysePaper(record, paperEditorSubject);
  return { name, raw, warnings: parsed.warnings, meta: parsed.meta, record, autoAnalyse: true };
}

function openPaperEditor(paper, questionId, replacing = false, returnKey = null) {
  paperFileRun += 1;
  const subjectId = paper ? paper.subjectId : paperSubject.value;
  // Stage new topics alongside question edits until Save.
  paperEditorSubject = structuredClone(workspace.subjects.find((subject) => subject.id === subjectId));
  paperEditorIndex = paperTopicIndex(paperEditorSubject);
  paperEditorExam = paper ? paper.examKey : paperExam.value;
  replacementPaper = replacing ? paper : null;
  paperEditorFocus = { key: returnKey, fallback: questionId ? "verify-questions-summary" : paper ? "manage-papers-summary" : "add-paper" };
  paperDrafts = paper && !replacing ? [{ name: "Saved paper", record: structuredClone(paper), warnings: [], meta: {} }] : [];
  pendingPaperDrafts = false;
  paperFiles.value = "";
  document.querySelector("#paper-text").value = "";
  document.querySelector("#paper-paste").open = false;
  document.querySelector("#paper-inputs").hidden = !!paper && !replacing;
  paperFiles.multiple = true;
  document.querySelector("#paper-editor-title").textContent = replacing ? "Replace previous paper" : "Import and review papers";
  paperSaveButton.textContent = replacing ? "Confirm replacement" : "Confirm and save papers";
  document.querySelector("#paper-match-filter").value = "all";
  paperWarnings.hidden = true;
  paperStatus.textContent = replacing
    ? "The existing paper and its links stay saved until you confirm the reviewed replacement."
    : `${paperEditorSubject.name} · ${examLabel(paperEditorExam)}`;
  showPaperError("");
  if (questionId) {
    paperDrafts[0].matchOnly = true;
    const question = paperDrafts[0].record.questions.find(item => item.id === questionId);
    document.querySelector("#paper-editor-title").textContent = "Review match";
    document.querySelector("#paper-draft-controls").hidden = true;
    paperSaveButton.hidden = false;
    paperSaveButton.disabled = false;
    const card = element("section", "", "surface paper-draft");
    const choices = element("div");
    card.append(element("h3", paper.year + " · " + questionLabel(question)), element("p", question.text));
    for (const line of [...(question.tasks || []), ...(question.options || [])]) card.append(element("p", line));
    const update = () => {
      paperSaveButton.textContent = question.topicIds.length || question.autoTopicIds?.length ? "Save match" : "Leave unmatched";
    };
    update();
    renderQuestionOptions(choices, question, update);
    card.append(choices);
    paperDraftList.replaceChildren(card);
  } else {
    renderPaperDrafts();
  }
  paperEditor.showModal();
  if (questionId) paperDraftList.querySelector("select").focus();
}

function paperTextField(label, key, object) {
  const field = inputField(label, key, object[key] || "");
  field.querySelector("input").addEventListener("input", (event) => {
    object[key] = event.target.value;
  });
  return field;
}

function renderQuestionOptions(container, question, updateSummary) {
  const subject = paperEditorSubject;
  const match = paperMatchState(question, subject, paperEditorIndex);
  const likely = suggestedPaperUnit(question, subject, match.suggestions);
  const entries = paperTopicEntries(subject);
  const linked = id => question.topicIds.includes(id) || question.autoTopicIds?.includes(id);
  const firstLink = entries.find(entry => linked(entry.topic.id));
  const unit = element("select");
  unit.add(new Option("Choose a unit", ""));
  for (const item of subject.units) unit.add(new Option(item.name, item.id));
  unit.value = firstLink?.unit.id || likely?.id || "";
  const search = element("input");
  search.type = "search";
  search.placeholder = "Topic or alias";
  const searchField = labelledImportField("Search all units", search);
  searchField.hidden = true;
  const toggle = action("Search all units", () => {
    searchField.hidden = !searchField.hidden;
    toggle.textContent = searchField.hidden ? "Search all units" : "Back to unit";
    unit.disabled = !searchField.hidden;
    showTopics();
    (searchField.hidden ? unit : search).focus();
  }, "link-button");
  const controls = element("div", "", "match-controls");
  controls.append(labelledImportField("Unit", unit), toggle);
  const selected = element("p", "", "field-hint");
  selected.setAttribute("role", "status");
  const list = element("div", "", "match-list");
  const add = element("details", "", "match-add");
  add.append(element("summary", "Add a missing topic"));
  const name = element("input");
  name.type = "text";
  const error = element("p", "", "form-error");
  error.setAttribute("role", "alert");
  add.append(labelledImportField("New topic in this unit", name),
    element("p", "Keep it selected and save to add it to your syllabus.", "field-hint"),
    action("Add and select", () => {
      const target = subject.units.find(item => item.id === unit.value);
      const key = normalizePaperText(name.value);
      if (!key) {
        error.textContent = "Enter a topic name.";
        return;
      }
      if (target.topics.some(topic => normalizePaperText(topic.name) === key)) {
        error.textContent = "This topic already exists in this unit.";
        return;
      }
      const topic = makeTopic(name.value.trim());
      target.topics.push(topic);
      paperEditorIndex = paperTopicIndex(subject);
      entries.push({ topic, unit: target });
      name.value = "";
      error.textContent = "";
      add.open = false;
      choose(topic.id, true);
    }), error);

  function choose(id, checked) {
    setPaperTopic(question, id, checked);
    updateSummary();
    showTopics();
    list.querySelector(`input[value="${CSS.escape(id)}"]`)?.focus();
  }

  function showTopics() {
    const searching = !searchField.hidden;
    const query = searching ? normalizePaperText(search.value) : "";
    add.hidden = searching || !unit.value;
    const names = entries.filter(({ topic }) => linked(topic.id)).map(({ topic }) => topic.name);
    selected.textContent = names.length ? "Linked topics: " + names.join(", ") : "No topic selected.";
    list.replaceChildren();
    const suggestions = match.suggestions;
    const order = new Map(suggestions.map((item, index) => [item.topic.id, index]));
    const rank = id => linked(id) ? -1 : order.get(id) ?? Infinity;
    const visible = entries.filter(({ topic, unit: owner }) => {
      if (searching) return [topic.name, ...(topic.aliases || [])].some(term => normalizePaperText(term).includes(query));
      if (unit.value) return owner.id === unit.value;
      return order.has(topic.id) || linked(topic.id);
    }).sort((a, b) => rank(a.topic.id) - rank(b.topic.id));
    if (!visible.length) {
      const message = searching ? "No topics found." : unit.value ? "This unit has no topics yet." :
        subject.units.length ? "Choose a unit or search for a topic." : "Add a unit in Subjects to start linking topics.";
      list.append(element("p", message, "field-hint"));
    }
    for (const { topic, unit: owner } of visible) {
      const id = topic.id;
      const automatic = question.autoTopicIds?.includes(id);
      const removed = question.rejectedTopicIds?.includes(id);
      const status = automatic ? " · Automatic" : removed ? " · Removed" : linked(id) ? " · Confirmed" : "";
      const label = topic.name + (searching || !unit.value ? " · " + owner.name : "") + status;
      const field = checkboxField("topic", label, !!linked(id), id);
      field.querySelector("input").addEventListener("change", event => choose(id, event.target.checked));
      const row = element("div", "", "paper-match-option");
      row.append(field);
      const suggestion = suggestions[order.get(id)];
      if (suggestion && !removed) row.append(element("p", "Matched words: " + suggestion.terms[0], "field-hint"));
      if (automatic) row.append(action(`Confirm ${topic.name}`, () => choose(id, true), "link-button"));
      list.append(row);
    }
  }

  unit.addEventListener("change", () => {
    add.open = false;
    name.value = "";
    error.textContent = "";
    showTopics();
  });
  search.addEventListener("input", showTopics);
  container.replaceChildren();
  if (likely) container.append(element("p", "Suggested unit: " + likely.name, "field-hint"));
  container.append(controls, searchField, selected, list, add);
  showTopics();
}

function setPaperTopic(question, id, confirmed) {
  question.topicIds = question.topicIds.filter((value) => value !== id);
  question.autoTopicIds = (question.autoTopicIds || []).filter((value) => value !== id);
  question.rejectedTopicIds = (question.rejectedTopicIds || []).filter((value) => value !== id);
  if (confirmed) question.topicIds.push(id);
  else question.rejectedTopicIds.push(id);
}

function renderPaperQuestion(draft, question) {
  const details = element("details", "", "surface paper-details question-editor");
  details.id = `paper-question-${question.id}`;
  const summary = element("summary");
  const updateSummary = () => {
    const { status } = paperMatchState(question, paperEditorSubject, paperEditorIndex);
    const label = status === "manual" ? "Manually confirmed" : status === "automatic" ? "Automatically matched" :
      status === "uncertain" ? "Needs review" : "Unmatched";
    summary.textContent = `${questionLabel(question)} · ${label}${question.text ? ` · ${question.text.slice(0, 70)}` : ""}`;
  };
  updateSummary();
  const body = element("div", "", "paper-question-fields");
  const fields = element("div", "", "form-grid");
  const marks = numericImportField("Known marks (optional)", "marks", question.marks,
    (value) => { question.marks = value; }, "any");
  const requirement = element("select");
  for (const [label, value] of [["Unknown", "unknown"], ["Compulsory", "compulsory"], ["Optional", "optional"]]) {
    requirement.add(new Option(label, value));
  }
  requirement.value = question.requirement;
  requirement.addEventListener("change", () => { question.requirement = requirement.value; });
  const kind = element("select");
  for (const [label, value] of [["Unknown", "unknown"], ["MCQ", "mcq"], ["Long answer", "long"]]) kind.add(new Option(label, value));
  kind.value = question.kind || "unknown";
  kind.addEventListener("change", () => { question.kind = kind.value; });
  fields.append(paperTextField("Question number (optional)", "number", question),
    paperTextField("Subpart (optional)", "subpart", question),
    paperTextField("Section (optional)", "section", question),
    paperTextField("Source unit (optional)", "sourceUnit", question),
    marks, labelledImportField("Classification", requirement),
    labelledImportField("Question type", kind), paperTextField("Bloom level (optional)", "bloom", question));
  fields.addEventListener("input", updateSummary);

  const text = element("textarea");
  text.rows = 3;
  text.value = question.text;
  text.addEventListener("input", () => { question.text = text.value; });
  const matching = element("details", "", "question-matches");
  const matchBody = element("div");
  matching.append(element("summary", "Review topic matches"), matchBody);
  const refreshMatches = () => {
    if (matching.open) renderQuestionOptions(matchBody, question, () => { updateSummary(); updateDraftCounts(); });
    updateSummary();
    updateDraftCounts();
  };
  matching.addEventListener("toggle", refreshMatches);
  const refreshDraft = () => {
    reanalysePaper({ questions: [question] }, paperEditorSubject, paperEditorIndex);
    refreshMatches();
  };
  kind.addEventListener("change", refreshDraft);
  fields.querySelector('[name="sourceUnit"]').addEventListener("change", refreshMatches);
  text.addEventListener("change", refreshDraft);
  body.append(fields, labelledImportField("Question text", text));
  for (const [key, label] of [["options", "MCQ options (one per line)"], ["tasks", "Internal tasks (one per line)"]]) {
    const lines = element("textarea");
    lines.rows = 2;
    lines.value = (question[key] || []).join("\n");
    lines.addEventListener("input", () => { question[key] = getLines(lines.value); });
    lines.addEventListener("change", refreshDraft);
    body.append(labelledImportField(label, lines));
  }
  const controls = element("div", "", "row-actions");
  controls.append(action("Split at cursor", () => {
    splitPaperQuestion(draft, question, text);
  }, "link-button"));
  if (draft.record.questions.indexOf(question) > 0) {
    controls.append(action("Merge with previous question", () => {
      mergePaperQuestion(draft, question);
    }, "link-button"));
  }
  controls.append(action("Remove question from draft", () => {
      draft.record.questions = draft.record.questions.filter((item) => item !== question);
      renderPaperDrafts();
    }, "link-button danger"));
  body.append(matching, controls);
  details.append(summary, body);
  return details;
}

function splitPaperQuestion(draft, question, field) {
  const first = question.text.slice(0, field.selectionStart).trim();
  const second = question.text.slice(field.selectionStart).trim();
  if (!first || !second) {
    showPaperError("Place the cursor inside the question text where you want to split it.");
    field.focus();
    return;
  }
  question.text = first;
  const extra = { ...newQuestion(), text: second, section: question.section, sourceUnit: question.sourceUnit };
  draft.record.questions.splice(draft.record.questions.indexOf(question) + 1, 0, extra);
  document.querySelector("#paper-match-filter").value = "all";
  showPaperError("");
  renderPaperDrafts();
  focusDraftQuestion(extra.id);
}

function mergePaperQuestion(draft, question) {
  const index = draft.record.questions.indexOf(question);
  const previous = draft.record.questions[index - 1];
  if (!previous) return;
  if (!window.confirm(`Merge this draft into ${questionLabel(previous)}? Review its marks and links before saving.`)) return;
  previous.text = [previous.text, question.text].filter(Boolean).join("\n");
  previous.options = [...(previous.options || []), ...(question.options || [])];
  previous.tasks = [...(previous.tasks || []), ...(question.tasks || [])];
  previous.topicIds = [...new Set([...previous.topicIds, ...question.topicIds])];
  previous.rejectedTopicIds = [...new Set([...(previous.rejectedTopicIds || []), ...(question.rejectedTopicIds || [])])]
    .filter((id) => !previous.topicIds.includes(id));
  previous.autoTopicIds = [...new Set([...(previous.autoTopicIds || []), ...(question.autoTopicIds || [])])]
    .filter((id) => !previous.topicIds.includes(id) && !previous.rejectedTopicIds.includes(id));
  if (previous.marks === null) previous.marks = question.marks;
  else if (question.marks !== null && previous.marks !== question.marks) previous.marks = null;
  if (previous.requirement !== question.requirement && question.requirement !== "unknown") previous.requirement = "unknown";
  if (previous.kind !== question.kind && question.kind !== "unknown") previous.kind = "unknown";
  draft.record.questions.splice(index, 1);
  document.querySelector("#paper-match-filter").value = "all";
  showPaperError("");
  renderPaperDrafts();
  focusDraftQuestion(previous.id);
}

function focusDraftQuestion(id) {
  const row = document.getElementById(`paper-question-${id}`);
  if (!row) return;
  row.closest(".paper-question-group").open = true;
  row.open = true;
  row.querySelector("textarea").focus();
}

function updateDraftCounts() {
  const questions = paperDrafts.flatMap((draft) => draft.record.questions);
  const counts = { manual: 0, automatic: 0, uncertain: 0, unmatched: 0 };
  for (const question of questions) {
    counts[paperMatchState(question, paperEditorSubject, paperEditorIndex).status] += 1;
  }
  document.querySelector("#paper-match-count").textContent = matchCountLabel(counts);
  document.querySelector("#paper-confirm-clear").disabled = !questions.some((question) => question.autoTopicIds?.length);
}

function renderGroupedDraft(draft, card, open, openGroups) {
  const grouped = new Map();
  const filter = document.querySelector("#paper-match-filter").value;
  for (const question of draft.record.questions) {
    const match = paperMatchState(question, paperEditorSubject, paperEditorIndex);
    if (filter !== "all" && filter !== match.state) continue;
    const key = question.number || "";
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(question);
  }
  if (!grouped.size) card.append(element("p", "No questions match this filter.", "field-hint"));
  for (const [key, questions] of grouped) {
    const group = element("details", "", "surface paper-details paper-question-group");
    group.dataset.paperGroup = `${draft.record.id}:${key}`;
    group.append(element("summary", `${key ? `Q${key}` : "Unnumbered"} · ${quantity(questions.length, "record")}`));
    group.open = openGroups.has(group.dataset.paperGroup) || grouped.size === 1;
    for (const question of questions) {
      const row = renderPaperQuestion(draft, question);
      row.open = open.has(row.id) || draft.record.questions.length === 1;
      group.append(row);
    }
    card.append(group);
  }
}

function renderPaperDrafts() {
  const inputs = document.getElementById("paper-inputs");
  const toggle = inputs.querySelector("summary");
  toggle.textContent = replacementPaper ? "Choose a different replacement" : "Add another paper";
  toggle.hidden = !paperDrafts.length;
  inputs.open = !paperDrafts.length;
  const open = new Set([...paperDraftList.querySelectorAll(".question-editor[open]")].map((item) => item.id));
  const openGroups = new Set([...paperDraftList.querySelectorAll(".paper-question-group[open]")].map((item) => item.dataset.paperGroup));
  paperDraftList.replaceChildren();
  for (const draft of paperDrafts) {
    const card = element("section", "", "surface paper-draft");
    const fields = element("div", "", "form-grid");
    fields.append(paperTextField("Examination year", "year", draft.record),
      paperTextField("Academic session", "academicSession", draft.record),
      numericImportField("Maximum attemptable marks (optional)", "maximumMarks", draft.record.maximumMarks,
        (value) => { draft.record.maximumMarks = value; }, "any"));
    card.append(element("h3", draft.name), fields);
    const marksLabel = element("p", offeredMarksLabel(draft.record), "field-hint");
    card.append(marksLabel);
    card.addEventListener("input", () => { marksLabel.textContent = offeredMarksLabel(draft.record); });
    const meta = draft.meta;
    const detected = [
      meta.subjectName, meta.subjectCode, meta.semester && `Semester ${meta.semester}`,
      meta.examKey && examLabel(meta.examKey),
    ].filter(Boolean);
    if (detected.length) card.append(element("p", `Detected: ${detected.join(" · ")}`, "field-hint"));
    if (meta.optionalPerMain) {
      card.append(element("p", `Paper instructions: attempt ${quantity(meta.optionalPerMain, "optional part")} per main question.`, "field-hint"));
    }
    if ((meta.examKey && meta.examKey !== paperEditorExam) ||
      (meta.subjectCode && paperEditorSubject.code && codeKey(meta.subjectCode) !== codeKey(paperEditorSubject.code))) {
      card.append(element("p", "The detected subject code or exam does not match this destination. Review it before saving.", "notice"));
    }
    for (const warning of draft.warnings) card.append(element("p", warning, "field-hint"));
    if (draft.pages) card.append(scanSources(draft.pages));
    if (draft.raw) {
      const raw = element("pre", draft.raw, "paper-source");
      raw.tabIndex = 0;
      card.append(makePaperDetails("Original extracted text", raw));
    }
    renderGroupedDraft(draft, card, open, openGroups);
    const actions = element("div", "", "row-actions");
    actions.append(action("Add question", () => {
      const question = newQuestion();
      draft.record.questions.push(question);
      document.querySelector("#paper-match-filter").value = "all";
      renderPaperDrafts();
      focusDraftQuestion(question.id);
    }));
    if (!document.querySelector("#paper-inputs").hidden) {
      actions.append(action("Remove paper from draft", () => {
        paperDrafts = paperDrafts.filter((item) => item !== draft);
        renderPaperDrafts();
      }, "link-button danger"));
    }
    card.append(actions);
    paperDraftList.append(card);
  }
  paperSaveButton.hidden = !paperDrafts.length;
  paperSaveButton.disabled = pendingPaperDrafts;
  document.querySelector("#paper-draft-controls").hidden = !paperDrafts.length;
  updateDraftCounts();
}

async function addPaperFiles(files) {
  if (!files.length) return;
  const run = ++paperFileRun;
  pendingPaperDrafts = true;
  paperSaveButton.disabled = true;
  paperWarnings.hidden = true;
  paperStatus.textContent = "Extracting question paper text…";
  const { sources, errors: warnings } = await readDocuments(files, true, () => run === paperFileRun);
  const extracted = [];
  for (const source of sources) {
    const raw = source.pages.map(page => page.text).join("\n");
    const result = source.scanned ? reconstructPages(source.pages) : { text: raw, warnings: [] };
    const draft = newPaperDraft(source.name, result.text, source.scanned ? undefined : paperPdfLines(source));
    if (source.scanned) {
      draft.raw = raw;
      draft.pages = source.pages;
      draft.warnings.push(...source.warnings, ...result.warnings);
      if (draft.record.questions.some(q => q.marks === null)) draft.warnings.push("Check questions with missing marks.");
    }
    extracted.push(draft);
  }
  if (run !== paperFileRun) return;
  pendingPaperDrafts = false;
  if (extracted.length && !stagePaperDrafts(extracted)) {
    paperSaveButton.disabled = false;
    return;
  }
  paperWarnings.replaceChildren(...warnings.map((warning) => element("li", warning)));
  paperWarnings.hidden = !warnings.length;
  paperStatus.textContent = extracted.length
    ? `${quantity(extracted.length, "draft")} added for review. Nothing has been saved.`
    : "No draft added. Choose a file or paste the text.";
  renderPaperDrafts();
}

function stagePaperDrafts(drafts) {
  if (replacementPaper) {
    if (drafts.length !== 1) {
      showPaperError("Select one paper at a time when replacing a saved paper.");
      return false;
    }
    if (paperDrafts.length && !window.confirm("Discard the current replacement draft? The saved paper will not change.")) return false;
    paperDrafts = drafts;
  } else paperDrafts.push(...drafts);
  return true;
}

function savePaperDrafts() {
  if (pendingPaperDrafts) return;
  if ([...paperDraftList.querySelectorAll('input[type="number"]')].some((input) => !input.validity.valid)) {
    showPaperError("Known marks must be non-negative, or blank if not stated.");
    return;
  }
  const records = paperDrafts.map(({ record, matchOnly }) => matchOnly ? record : ({
    ...record, year: record.year.trim(), academicSession: record.academicSession.trim(),
    questions: record.questions.map((question) => ({
      ...question, text: question.text.trim(), number: question.number.trim(), subpart: question.subpart.trim(),
      section: question.section.trim(), sourceUnit: question.sourceUnit.trim(), bloom: (question.bloom || "").trim(),
    })),
  }));
  if (!records.length || !records.every(validPaper)) {
    showPaperError("Enter a four-digit exam year, an academic session, and text for every saved question. Remove any blank drafts.");
    return;
  }
  for (const [index, record] of records.entries()) {
    if (paperDrafts[index].autoAnalyse) reanalysePaper(record, paperEditorSubject);
  }
  if (replacementPaper && !window.confirm("Replace only this saved paper and its question links with the reviewed draft? Your syllabus and other papers will not change.")) return;

  const ids = new Set(records.map((record) => record.id));
  const next = (workspace.papers || []).filter((record) => !ids.has(record.id));
  for (const record of records) {
    const original = (workspace.papers || []).find((paper) => paper.id === record.id);
    const sameSitting = original && original.year === record.year &&
      normalizePaperText(original.academicSession) === normalizePaperText(record.academicSession) &&
      comparablePaper(original) === comparablePaper(record);
    const identical = next.filter((paper) => paper.subjectId === record.subjectId && paper.examKey === record.examKey &&
      comparablePaper(paper) === comparablePaper(record));
    if (!sameSitting && identical.some((paper) => paper.year === record.year &&
      normalizePaperText(paper.academicSession) === normalizePaperText(record.academicSession))) {
      showPaperError("A paper with the same questions already exists for that year and session.");
      return;
    }
    const possibleDuplicate = next.some(paper => paper.subjectId === record.subjectId && paper.examKey === record.examKey &&
      paper.year === record.year && normalizePaperText(paper.academicSession) === normalizePaperText(record.academicSession) &&
      similarPaper(paper, record));
    if (!sameSitting && possibleDuplicate && !window.confirm("A very similar paper already exists for this year and session. Only save if this is a different paper. Continue?")) return;
    if (!sameSitting && identical.length && !window.confirm("A different exam sitting has identical question text. Save this as a separate paper?")) return;
    next.push(record);
  }
  // Only commit new topics that still have a confirmed link in a saved draft.
  const confirmed = new Set(records.flatMap(record => record.questions.flatMap(q => q.topicIds)));
  const subject = workspace.subjects.find(item => item.id === paperEditorSubject.id);
  for (const target of subject.units) {
    const staged = paperEditorSubject.units.find(item => item.id === target.id);
    const existing = new Set(target.topics.map(topic => topic.id));
    for (const topic of staged.topics) {
      if (!existing.has(topic.id) && confirmed.has(topic.id)) target.topics.push(topic);
    }
  }
  // A single-question review leaves the original paper order and metadata intact.
  if (paperDrafts[0]?.matchOnly) {
    workspace.papers = workspace.papers.map(item => item.id === records[0].id ? records[0] : item);
  } else {
    workspace.papers = next;
  }
  syncPreparation(workspace);
  const returnFocus = paperEditorFocus;
  closePaperEditor();
  saveWorkspace("Papers saved. Analysis updated.");
  focusPaperControl(returnFocus.key, returnFocus.fallback);
}

function closePaperEditor() {
  if (scanDialog.open) closeScan(false);
  paperFileRun += 1;
  paperEditor.close();
  paperDrafts = [];
  replacementPaper = null;
  paperDraftList.replaceChildren();
}

function closePaperDialogs() {
  if (paperEditor.open) closePaperEditor();
  if (paperDetail.open) paperDetail.close();
}

paperSubject.addEventListener("change", renderPaperView);
paperExam.addEventListener("change", renderPaperView);
document.querySelector("#add-paper").addEventListener("click", () => openPaperEditor());
document.querySelector("#close-paper-editor").addEventListener("click", closePaperEditor);
document.querySelector("#close-paper-topic").addEventListener("click", () => paperDetail.close());
for (const dialog of [paperEditor, paperDetail]) {
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closePaperDialogs();
    }
  });
}
document.querySelector("#paper-camera").onclick = () => cameraInput(addPaperFiles);
paperFiles.addEventListener("change", () => {
  addPaperFiles([...paperFiles.files]);
  paperFiles.value = "";
});
document.querySelector("#parse-paper-text").addEventListener("click", () => {
  const input = document.querySelector("#paper-text");
  const raw = input.value.trim();
  if (!raw) {
    showPaperError("Paste some question paper text to continue.");
    return;
  }
  if (!stagePaperDrafts([newPaperDraft("Pasted paper", raw)])) return;
  input.value = "";
  showPaperError("");
  renderPaperDrafts();
});
document.querySelector("#new-manual-paper").addEventListener("click", () => {
  if (!stagePaperDrafts([newPaperDraft("Manual paper", "")])) return;
  showPaperError("");
  renderPaperDrafts();
});
paperSaveButton.addEventListener("click", savePaperDrafts);
document.querySelector("#paper-match-filter").addEventListener("change", renderPaperDrafts);
document.querySelector("#paper-confirm-clear").addEventListener("click", () => {
  const visibleState = document.querySelector("#paper-match-filter").value;
  if (visibleState === "unmatched" || visibleState === "ambiguous") document.querySelector("#paper-match-filter").value = "matched";
  let total = 0;
  for (const draft of paperDrafts) {
    for (const question of draft.record.questions) {
      const automatic = question.autoTopicIds || [];
      for (const id of automatic) setPaperTopic(question, id, true);
      total += automatic.length;
    }
  }
  paperStatus.textContent = `${quantity(total, "automatic link")} confirmed in the drafts. Save to keep the changes.`;
  renderPaperDrafts();
});
