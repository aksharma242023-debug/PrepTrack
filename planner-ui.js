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
  line.append(date ? element("span", "Exam " + date) : label);
  const details = element("details");
  const units = getExamUnits(subject, exam);
  details.append(element("summary", "Exam pattern · " + quantity(units.length, "included unit")));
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
    label.hidden = !selected.checked;
    assumed.disabled = !selected.checked;
    details.hidden = !selected.checked;
    fields.hidden = !confirm.checked;
    for (const field of grid.querySelectorAll("input")) field.disabled = !selected.checked || !confirm.checked;
    total.textContent = "Paper total · " + (inputs.mains.value * inputs.marks.value) + " attemptable marks";
  }
  fields.append(grid, total);
  details.append(fields);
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
    return { id: subject.id, assumed: date ? null : assumed.value || null, pattern };
  };
}

function showStudyTime() {
  const last = studyFields.mode.value === "last";
  for (const [key, show] of Object.entries({ days: !last, hours: !last, preset: last,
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
    f.depth.value = settings.depth;
    f.examKey.value = settings.examKey;
    f.cover.checked = settings.cover;
    if (settings.mode === "scheduled") {
      f.days.value = settings.days;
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
      return studySubjectForm(subject, exam, settings?.examKey === exam.key ? choice : null,
        settings ? !!choice : subject.type === "theory");
    });
  }
  f.examKey.onchange = subjects;
  subjects();
  document.getElementById("study-settings").open = !plan;
  document.getElementById("study-build").textContent = plan ? "Recalculate remaining plan" : "Create plan";
  document.getElementById("study-new").hidden = !plan;
  studyForm.onsubmit = event => {
    event.preventDefault();
    try {
      const choices = readChoices.map(read => read()).filter(Boolean);
      if (!choices.length) throw Error("Select a subject first. Add subjects in Subjects if needed.");
      const last = f.mode.value === "last";
      const minutes = last ? Number(f.preset.value === "custom" ? f.minutes.value : f.preset.value) :
        Math.floor(Number(f.hours.value) * 60 + 1e-8);
      const options = { choices, minutes, days: last ? 1 : Number(f.days.value), examKey: f.examKey.value,
        cover: f.cover.checked, depth: f.depth.value, mode: f.mode.value };
      const fresh = event.submitter?.id === "study-new";
      if (plan && fresh && !window.confirm("Replace unfinished tasks and edits? Completed sessions stay in history.")) return;
      if (plan && !fresh && plan.settings.examKey !== options.examKey)
        throw Error("Choose Start new plan to switch exams. This keeps the two exam scopes separate.");
      const next = makeStudyPlan(workspace, options, fresh ? null : plan);
      if (plan && fresh) next.history = [...plan.history, ...plan.tasks.filter(t => t.done)];
      workspace.studyPlan = next;
      saveStudy("Study plan updated.");
    } catch (error) {
      studyAlert(error.message);
    }
  };
}

function saveStudy(message) {
  saveWorkspace(message);
  renderStudy();
}

function studyRow(plan, task, source, index) {
  const row = element("div", "", "study-task");
  const done = studyFinished(task, source);
  const outside = source?.date && task.date && task.date > source.date;
  const title = source?.title || task.title;
  const info = element("div");
  const check = studyCheck(info, title, done);
  check.disabled = done || !!outside || !source || !task.date || task.date > planDate();
  check.onchange = () => {
    if (completeStudyTask(workspace, task, source)) saveStudy("Task completed.");
  };
  const status = done ? "Completed" : outside ? "Exam date changed · reschedule" : source?.status || "Source missing or outside scope";
  const unit = source?.unit || task.unit;
  info.append(element("p", [source?.subject || task.subject, unit, status, task.minutes + " min",
    task.pinned && "Adjusted"].filter(Boolean).join(" · "), "study-meta"),
    element("p", !done && source ? studyReason(source) : task.reason, "field-hint"));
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
    saveStudy("Task adjusted.");
  });
  controls.append(label, apply);
  for (const direction of [-1, 1]) {
    const button = action(direction < 0 ? "Move up" : "Move down", () => {
      if (reorderStudyTask(plan, task, direction)) saveStudy("Order saved.");
    });
    const sibling = plan.tasks.filter(t => t.date === task.date)[index + direction];
    button.disabled = !sibling || sibling.done;
    controls.append(button);
  }
  controls.append(action("Remove", () => {
    plan.omitted.push(task.id);
    plan.tasks.splice(plan.tasks.indexOf(task), 1);
    saveStudy("Task removed.");
  }));
  edit.append(controls, element("p", "Clear the date to set aside. Recalculating tries to fit it again.", "field-hint"));
  row.append(edit);
  return row;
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
  heading.append(element("h2", (mode === "last" ? "Last-minute revision" : "Daily checklist") +
    " · " + exams.find(e => e.key === examKey).name),
    action("Reschedule unfinished", () => {
      workspace.studyPlan = makeStudyPlan(workspace, plan.settings, plan);
      saveStudy("Unfinished work rescheduled from today.");
    }));
  root.append(heading, element("p", plan.start + " · " + quantity(days, "day") + " · " +
    minutes + " min per day. Rescheduling starts a new window today and keeps your edits.", "field-hint"));
  if (plan.tasks.some(t => t.date && t.date < planDate() && !studyFinished(t, currentStudySource(sources, t))))
    root.append(element("p", "You have unfinished tasks from earlier days.", "notice"));
  for (const message of plan.warnings) root.append(element("p", "At planning time · " + message, "notice"));
  const dates = [...new Set(plan.tasks.map(t => t.date))].sort();
  if (!dates.length) root.append(emptyState("No tasks scheduled. Check dates, available time and included units."));
  for (const date of dates) {
    const day = plan.tasks.filter(t => t.date === date);
    const done = day.filter(t => studyFinished(t, currentStudySource(sources, t))).length;
    const card = element("details", "", "surface study-card");
    card.open = !date || date === planDate() || date === dates[0];
    const summary = date ? (date === planDate() ? "Today" : dateFormat.format(new Date(date))) +
      " · " + dayMinutes(day, date) + " / " + minutes + " min" : "Unscheduled";
    card.append(element("summary", summary + " · " + done + "/" + day.length + " complete"));
    day.forEach((t, i) => card.append(studyRow(plan, t, currentStudySource(sources, t), i)));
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
    if (date && date >= planDate() && !subject.exams[plan.settings.examKey].paperDate)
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
