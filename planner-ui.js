"use strict";

const studyForm = document.getElementById("study-form");
const studyFields = studyForm.elements;

function studyAlert(message) {
  const alert = document.getElementById("study-alert");
  alert.textContent = message;
  if (message) alert.focus();
}

function studyField(container, label, value, min = 0, max = 1000) {
  const field = element("label", label);
  const input = element("input");
  input.type = "number";
  input.required = true;
  input.min = min;
  input.max = max;
  input.value = value;
  field.append(input);
  container.append(field);
  return input;
}

function studyCheck(container, text, checked) {
  const label = element("label", "", "choice");
  const input = element("input");
  input.type = "checkbox";
  input.checked = checked;
  label.append(input, element("span", text));
  container.append(label);
  return input;
}

function prerequisiteEditor(container, units, saved) {
  const topics = units.flatMap(u => u.topics);
  const names = new Map(topics.map(t => [t.id, t.name]));
  const edges = [...(saved || [])];
  if (topics.length < 2 && !edges.length) return () => edges;
  const panel = element("details");
  panel.append(element("summary", "Learning order"),
    element("p", "Optional suggestions use topic names only. Check each link against your course before adding it.", "field-hint"));
  const list = element("div");
  const message = element("p", "", "field-hint");
  message.setAttribute("role", "status");
  const grid = element("div", "", "study-grid");
  function picker(title) {
    const label = element("label", title);
    const select = element("select");
    for (const unit of units) {
      for (const t of unit.topics) select.add(new Option(unit.name + " · " + t.name, t.id));
    }
    label.append(select);
    grid.append(label);
    return select;
  }
  const first = picker("Learn first"), next = picker("Then learn");
  if (topics.length > 1) next.selectedIndex = 1;
  function add(edge) {
    if (exists(edge)) return;
    if (!validStudyEdges([...edges, edge])) {
      message.textContent = "Circular link. A topic cannot depend on itself, even through another topic.";
      return;
    }
    edges.push(edge);
    render();
  }
  const exists = e => edges.some(x => x.before === e.before && x.after === e.after);
  function render() {
    message.textContent = "";
    list.replaceChildren();
    for (const e of [...edges, ...suggestedSteps(topics).filter(e => !exists(e))]) {
      const row = element("div", "", "row-actions");
      row.append(element("span", (names.get(e.before) || "Outside scope") + " → " + (names.get(e.after) || "Outside scope")),
        exists(e) ? action("Remove link", () => { edges.splice(edges.indexOf(e), 1); render(); }, "link-button") :
          action("Add suggestion", () => add(e), "link-button"));
      list.append(row);
    }
  }
  render();
  panel.append(list);
  if (topics.length > 1) panel.append(grid, action("Add prerequisite", () => add({ before: first.value, after: next.value })));
  panel.append(message);
  container.append(panel);
  return () => edges;
}

function studySubjectForm(subject, exam, savedChoice, select) {
  const row = element("div", "", "study-subject");
  const line = element("div", "", "row-actions");
  const selected = studyCheck(line, subject.name, select);
  const date = subject.exams[exam.key].paperDate;
  const assumed = element("input");
  assumed.type = "date";
  assumed.value = savedChoice?.assumed || "";
  const label = element("label", "Assumed exam date");
  label.append(assumed);
  const start = workspace.exams[exam.key].startDate;
  const fallback = start && daysUntil(start) >= 0 ? start : null;
  const deadline = element("span", "", "field-hint");
  line.append(deadline);
  const details = element("details");
  const units = getExamUnits(subject, exam);
  details.append(element("summary", "Advanced · learning order and exam pattern"));
  if (!date) details.append(label);
  const readEdges = prerequisiteEditor(details, units, savedChoice?.edges);
  const pattern = savedChoice?.pattern;
  const confirm = studyCheck(details, "Use my confirmed pattern", !!pattern);
  const fields = element("div");
  fields.append(element("p", "Enter counts per main question. Leave unused question types at zero. Unit marks below control the time split. Use equal values for equal time.", "field-hint"));
  const grid = element("div", "", "study-grid");
  const inputs = {};
  for (const [key, name] of Object.entries({ mains: "Main questions in paper", marks: "Attemptable marks per main",
    short: "Compulsory MCQs", shortMarks: "Marks per MCQ", offered: "Long answers offered",
    attempt: "Long answers to attempt", longMarks: "Marks per long answer" })) {
    const min = ["mains", "marks"].includes(key) ? 1 : 0;
    inputs[key] = studyField(grid, name, pattern?.[key] ?? min, min);
  }
  const weights = units.map(u => ({ id: u.id, input: studyField(grid, u.name + " · unit marks",
    pattern?.weights.find(w => w.id === u.id)?.marks ?? 1, 1, 10000) }));
  const total = element("p", "", "field-hint");
  function update() {
    const end = date || assumed.value || fallback;
    deadline.textContent = end ? (date ? "Paper " : assumed.value ? "Assumed " : "Exam start ") +
      end + " · " + quantity(Math.max(0, daysUntil(end) + 1), "day") : "No date saved";
    label.hidden = !selected.checked;
    assumed.disabled = !selected.checked;
    details.hidden = !selected.checked;
    fields.hidden = !confirm.checked;
    for (const field of grid.querySelectorAll("input")) field.disabled = !selected.checked || !confirm.checked;
    total.textContent = "Paper total · " + (inputs.mains.value * inputs.marks.value) + " attemptable marks";
  }
  fields.append(grid, total);
  const preset = universityPattern(exam.key, units);
  const applyPreset = action("University preset · " + preset.mains + " units · " + preset.mains * preset.marks + " marks", () => {
    confirm.checked = true;
    for (const [key, field] of Object.entries(inputs)) field.value = preset[key];
    for (const w of weights) w.input.value = preset.marks;
    update();
  });
  details.append(applyPreset, element("p", "Keeps your " + quantity(units.length, "included unit") +
    ". Change scope in the exam panel.", "field-hint"), fields);
  row.append(line, details);
  row.addEventListener("input", update);
  update();
  document.getElementById("study-subjects").append(row);
  return () => {
    if (!selected.checked) return null;
    const pattern = confirm.checked ? {
      ...Object.fromEntries(Object.entries(inputs).map(([key, field]) => [key, Number(field.value)])),
      weights: weights.map(w => ({ id: w.id, marks: Number(w.input.value) })),
    } : null;
    if (pattern && !validPattern(pattern)) {
      details.open = true;
      throw Error(subject.name + " · Check marks per question, the number to attempt and the marks available per main question.");
    }
    return { id: subject.id, edges: readEdges(), assumed: date ? null : assumed.value || null, pattern };
  };
}

function showStudyTime() {
  const last = studyFields.mode.value === "last";
  for (const [key, show] of Object.entries({ hours: !last, preset: last,
    minutes: last && studyFields.preset.value === "custom" })) {
    const input = studyFields[key];
    input.disabled = !show;
    input.parentElement.hidden = !show;
  }
}

function configureStudy(plan) {
  const settings = plan?.settings;
  const f = studyFields;
  studyForm.reset();
  if (settings) {
    f.mode.value = settings.mode;
    f.strategy.value = settings.strategy || (settings.mode === "last" ? "revise" : "score");
    f.depth.value = settings.depth;
    f.examKey.value = settings.examKey;
    f.cover.checked = settings.cover;
    if (settings.mode === "scheduled") {
      f.hours.value = (Math.ceil(settings.minutes * 100 / 60) / 100).toFixed(2);
    } else {
      f.preset.value = String(settings.minutes);
      if (!f.preset.value) f.preset.value = "custom";
      f.minutes.value = settings.minutes;
    }
  }
  f.mode.onchange = f.preset.onchange = showStudyTime;
  showStudyTime();
  let readChoices;
  function subjects() {
    document.getElementById("study-subjects").replaceChildren();
    const exam = exams.find(e => e.key === f.examKey.value);
    readChoices = workspace.subjects.map(subject => {
      const choice = settings?.choices.find(c => c.id === subject.id);
      const pref = workspace.studyPreferences?.find(item => item.id === subject.id && item.examKey === exam.key);
      return studySubjectForm(subject, exam, (settings?.examKey === exam.key && choice) || pref,
        settings ? !!choice : subject.type === "theory");
    });
  }
  f.examKey.onchange = subjects;
  subjects();
  document.getElementById("study-settings").open = !plan;
  document.getElementById("study-build").textContent = plan ? "Recalculate remaining plan" : "Build roadmap";
  document.getElementById("study-new").hidden = !plan;
  studyForm.onsubmit = event => {
    event.preventDefault();
    try {
      const choices = readChoices.map(read => read()).filter(Boolean);
      if (!choices.length) throw Error("Select a subject first. Add subjects in Subjects if needed.");
      const last = f.mode.value === "last";
      const minutes = last ? Number(f.preset.value === "custom" ? f.minutes.value : f.preset.value) :
        Math.floor(Number(f.hours.value) * 60 + 1e-8);
      const options = { choices, minutes, days: 1, strategy: f.strategy.value, examKey: f.examKey.value,
        cover: f.cover.checked, depth: f.depth.value, mode: f.mode.value };
      const fresh = event.submitter?.id === "study-new";
      if (plan && fresh && !window.confirm("Replace unfinished tasks and edits? Completed sessions stay in history.")) return;
      if (plan && !fresh && plan.settings.examKey !== options.examKey)
        throw Error("Choose Start new plan to switch exams. This keeps the two exam scopes separate.");
      const next = makeStudyPlan(workspace, options, fresh ? null : plan);
      if (plan && fresh) next.history = [...plan.history, ...plan.tasks.filter(t => t.done)];
      const kept = (workspace.studyPreferences || []).filter(item =>
        item.examKey !== options.examKey || !choices.some(c => c.id === item.id));
      workspace.studyPreferences = kept.concat(choices.map(({ id, edges, pattern }) =>
        ({ id, examKey: options.examKey, edges, pattern })));
      workspace.studyPlan = next;
      saveStudy("Study plan updated.");
    } catch (error) {
      studyAlert(error.message);
    }
  };
}

function saveStudy(message) {
  const expanded = new Set(Array.from(document.querySelectorAll(".study-session[open] .study-task"),
    row => row.dataset.task));
  saveWorkspace(message, null, true, false);
  renderStudy();
  for (const row of document.querySelectorAll(".study-session .study-task")) {
    if (!expanded.has(row.dataset.task)) continue;
    row.closest(".study-session").open = true;
    row.closest(".study-card").open = true;
  }
}

function openStudySource(source, settings) {
  const exam = exams.find(e => e.key === settings.examKey);
  window.addEventListener("hashchange", () => {
    let target;
    if (source.topic) {
      target = document.getElementById(exam.id + "-topic-" + source.id);
      for (let node = target; node; node = node.parentElement) {
        if (node.tagName === "DETAILS") node.open = true;
      }
    } else {
      bankSubject.value = source.subjectId;
      bankExam.value = settings.examKey;
      bankMode.value = "priority";
      renderBank(true);
      target = document.getElementById("bank-priority-" + source.id + "-status");
      const details = target?.closest("article").querySelector("details");
      if (details) details.open = true;
    }
    target?.focus();
    target?.scrollIntoView({ block: "center" });
  }, { once: true });
  goToView(source.topic ? exam.id : "must-do");
}

function refreshRoadmap(plan, subjectId, examKey) {
  if (!plan?.settings.strategy || (examKey && plan.settings.examKey !== examKey)) return;
  if (subjectId && !plan.settings.choices.some(c => c.id === subjectId)) return;
  workspace.studyPlan = makeStudyPlan(workspace, plan.settings, plan);
}

function studyRow(plan, task, source, index) {
  const row = element("div", "", "study-task");
  row.dataset.task = task.id;
  const done = studyFinished(task, source);
  const outside = source?.date && task.date && task.date > source.date;
  const title = source?.title || task.title;
  const info = element("div");
  const waiting = source?.requires?.length;
  if (done) row.classList.add("study-completed");
  const check = studyCheck(info, title, done);
  check.setAttribute("aria-label", (task.kind === "topic" ? "Complete topic " : "Mark prepared ") + title);
  check.disabled = done || !!waiting || !!outside || !source || !task.date || task.date > planDate();
  check.onchange = () => {
    if (completeStudyTask(workspace, task, source)) {
      refreshRoadmap(plan);
      saveStudy("Task completed. Roadmap updated.");
    }
  };
  const status = done ? "Completed" : outside ? "Exam date changed · reschedule" : source?.status || "Source missing or outside scope";
  const context = task.date ? "" : (source?.subject || task.subject) + " · " + (source?.unit || task.unit);
  info.append(element("p", [context, status, task.minutes + " min",
    task.pinned && "Adjusted"].filter(Boolean).join(" · "), "study-meta"),
    element("p", !done && source ? studyReason(source) : task.reason, "field-hint"));
  if (waiting && !done) info.append(element("p", "Complete first · " +
    source.requires.map(s => s.title).join(", "), "field-hint"));
  if (source && !done && !waiting && source.group)
    info.append(element("p", "Tick when prepared to update Must-Do Questions.", "field-hint"));
  if (source) info.append(action(source.topic ? "Open syllabus topic" : "Open Must-Do Question",
    () => openStudySource(source, plan.settings), "link-button"));
  row.append(info);
  if (done) return row;
  const edit = element("details");
  edit.append(element("summary", "Adjust"));
  const controls = element("div", "", "row-actions");
  const minutes = studyField(controls, "Minutes", task.minutes, 1, 1440);
  const label = element("label", "Study date");
  const date = element("input");
  date.type = "date";
  date.min = planDate();
  date.max = new Date(Date.parse(plan.start) + (plan.settings.days - 1) * millisecondsPerDay).toISOString().slice(0, 10);
  date.value = task.date || "";
  label.append(date);
  const apply = action("Apply", () => {
    if (!editStudyTask(plan, task, Number(minutes.value), date.value || null, source)) {
      studyAlert("Choose a date within the study window and before or on the exam, with enough free minutes. Clear the date to set aside.");
      return;
    }
    if (task.date) refreshRoadmap(plan);
    saveStudy("Task adjusted.");
  });
  controls.append(label, apply);
  for (const direction of [-1, 1]) {
    const button = action(direction < 0 ? "Move up" : "Move down", () => {
      if (reorderStudyTask(plan, task, direction)) {
        refreshRoadmap(plan);
        saveStudy("Order saved.");
      }
    });
    const sibling = plan.tasks.filter(t => t.date === task.date)[index + direction];
    button.disabled = !sibling || sibling.done ||
      (direction < 0 ? source?.requires : source?.unlocks)?.some(s => s.id === sibling.id);
    controls.append(button);
  }
  controls.append(action("Remove", () => {
    plan.omitted.push(task.id);
    plan.tasks.splice(plan.tasks.indexOf(task), 1);
    refreshRoadmap(plan);
    saveStudy("Task removed.");
  }));
  edit.append(controls, element("p", "Clear the date to set aside this step and any dependent work. Recalculate to fit them again.", "field-hint"));
  row.append(edit);
  return row;
}

function sessionCard(session, plan, number, scheduled) {
  const block = element("details", "", "study-session");
  const header = element("summary");
  header.append(element("strong", number + ". " + session.title),
    element("span", [session.subject, session.unit, session.minutes + " min",
      session.done + "/" + session.items.length + " complete"].join(" · "), "study-meta"),
    element("span", session.objective, "field-hint"));
  block.append(header);
  for (const item of session.items) {
    block.append(studyRow(plan, item.task, item.source, item.index));
  }
  const related = [...session.practice].filter(q => !session.items.some(item => item.source === q));
  if (related.length) {
    const practice = element("details", "", "study-practice");
    practice.append(element("summary", "Related Must-Do Questions · " + related.length));
    for (const q of related) {
      const label = scheduled.has(q) ? "In roadmap" : "Extra practice";
      practice.append(action(label + " · " + q.title,
        () => openStudySource(q, plan.settings), "link-button"));
    }
    block.append(practice);
  }
  return block;
}

function renderStudy() {
  const plan = workspace.studyPlan;
  configureStudy(plan);
  studyAlert("");
  const root = document.getElementById("study-days");
  root.replaceChildren();
  if (!plan) return;
  const { sources } = studySources(workspace, plan.settings);
  const { minutes, mode, examKey, days } = plan.settings;
  const heading = element("div", "", "section-heading");
  heading.append(element("h2", (studyStrategies[plan.settings.strategy] || (mode === "last" ? "Last-minute revision" : "Daily checklist")) +
    " · " + exams.find(e => e.key === examKey).name),
    action("Reschedule unfinished", () => {
      workspace.studyPlan = makeStudyPlan(workspace, plan.settings, plan);
      saveStudy("Unfinished work rescheduled from today.");
    }));
  if (plan.tasks.some(t => t.date)) heading.append(action("Print roadmap", () => printRoadmap(plan, sources)));
  root.append(heading, element("p", plan.start + " · " + quantity(days, "day") + " · " +
    minutes + " min per day. Rescheduling keeps your edits and starts from today.", "field-hint"));
  const view = studySessions(plan, sources);
  const summary = planningSummary(view, plan.warnings);
  if (summary) root.append(element("p", "Plan summary · " + summary, "notice"));
  if (!view.days.length) root.append(emptyState("No sessions fit right now. Check your exam time or adjust your study settings."));
  const scheduled = new Set(plan.tasks.filter(t => t.date).map(t => currentStudySource(sources, t)));
  let number = 0;
  for (const day of view.days) {
    const card = element("details", "", "surface study-card");
    card.open = day.date === planDate() || day === view.days[0];
    const label = day.date === planDate() ? "Today" : dateFormat.format(new Date(day.date));
    card.append(element("summary", [label, quantity(day.sessions.length, "session"),
      day.minutes + " / " + minutes + " min", day.done + "/" + day.count + " complete"].join(" · ")));
    for (const session of day.sessions) card.append(sessionCard(session, plan, ++number, scheduled));
    root.append(card);
  }

  if (plan.history.length) {
    const history = element("details", "", "surface study-card");
    history.append(element("summary", "Completed history · " + plan.history.length));
    for (const t of plan.history) history.append(element("p", [t.date, t.subject, t.unit, t.title, t.minutes + " min"].join(" · ")));
    root.append(history);
  }
}

function renderToday() {
  const root = document.getElementById("today-study");
  const plan = workspace.studyPlan;
  const upcoming = getUpcoming(workspace);
  const live = plan && studySources(workspace, plan.settings);
  if (live) for (const [id, date] of live.deadlines) {
    const subject = workspace.subjects.find(s => s.id === id);
    if (date && date >= planDate() && !subject.exams[plan.settings.examKey].paperDate &&
        plan.settings.choices.some(c => c.id === id && c.assumed))
      upcoming.push({ date, name: subject.name + " (assumed)" });
  }
  const next = upcoming.sort((a, b) => a.date.localeCompare(b.date))[0];
  root.replaceChildren(element("p", next ? "Next exam · " + next.name + " · " + next.date : "No upcoming exam date"));
  if (!plan) {
    root.append(element("p", "Choose your subjects and available time to get started.", "field-hint"));
    return;
  }
  const day = plan.tasks.filter(t => t.date === planDate());
  const pending = day.filter(t => !studyFinished(t, currentStudySource(live.sources, t)));
  const left = dayMinutes(pending, planDate());
  const active = daysUntil(plan.start) <= 0 && daysUntil(plan.start) > -plan.settings.days;
  root.append(element("p", (active ? plan.settings.minutes : 0) + " min available · " +
    (day.length - pending.length) + "/" + day.length + " complete · " + left + " min of work left", "study-meta"));
  if (!day.length) root.append(element("p", "No tasks today. Open the planner to reschedule.", "field-hint"));
  else {
    const progress = element("progress");
    progress.max = day.length;
    progress.value = day.length - pending.length;
    progress.setAttribute("aria-label", "Today's tasks completed");
    root.append(progress);
  }
  for (const t of pending.slice(0, 3)) {
    const s = currentStudySource(live.sources, t);
    root.append(element("p", t.minutes + " min · " + t.subject + " · " +
      (s?.title || "Check missing source in planner"), "study-next"));
  }
}
