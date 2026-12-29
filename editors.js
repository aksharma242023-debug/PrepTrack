const editor = document.querySelector("#editor");
const editorForm = document.querySelector("#editor-form");
const editorFields = document.querySelector("#editor-fields");
const editorSubmit = document.querySelector("#editor-submit");
let applyEditor;

function showFormError(form, message) {
  const error = form.querySelector(".form-error");
  error.textContent = message;
  error.hidden = !message;
}

function readAcademicForm(form) {
  showFormError(form, "");
  const fields = new FormData(form);
  const student = {
    name: fields.get("studentName").trim(),
    programme: fields.get("programme").trim(),
    semester: fields.get("semester").trim(),
    academicSession: fields.get("academicSession").trim(),
  };
  const examDates = {
    midSem: fields.get("midSemStart") || null,
    endSem: fields.get("endSemStart") || null,
  };

  if (![student.programme, student.semester, student.academicSession].every(hasText)) {
    showFormError(form, "Enter your programme, semester, and academic session.");
    return null;
  }
  if (!Object.values(examDates).every(isValidDate)) {
    showFormError(form, "Enter valid examination dates or leave them blank.");
    return null;
  }
  return { student, examDates, times: { midSem: fields.get("midSemTime") || null, endSem: fields.get("endSemTime") || null } };
}

function fillAcademicForm(form, data) {
  form.elements.studentName.value = data.student.name;
  form.elements.programme.value = data.student.programme;
  form.elements.semester.value = data.student.semester;
  form.elements.academicSession.value = data.student.academicSession;
  for (const { key } of exams) form.elements[key + "Time"].value = data.exams[key].startTime || "";
  form.elements.midSemStart.value = data.exams.midSem.startDate || "";
  form.elements.endSemStart.value = data.exams.endSem.startDate || "";
}

function inputField(label, name, value = "", type = "text", required = false) {
  const input = element("input");
  input.type = type;
  input.name = name;
  input.value = value;
  input.required = required;
  if (type === "date") input.max = "9999-12-31";
  const field = element("label", label, "field");
  field.append(input);
  return field;
}

function categoryField(type) {
  const field = element("label", "Category", "field");
  const select = element("select");
  select.name = "type";
  select.add(new Option("Theory", "theory"));
  select.add(new Option("Practical", "practical"));
  select.value = type;
  field.append(select);
  return field;
}

function listField(label, hint) {
  const field = element("label", label, "field");
  const textarea = element("textarea");
  textarea.name = "entries";
  textarea.rows = 5;
  textarea.required = true;
  textarea.setAttribute("aria-describedby", "bulk-hint");
  const help = element("p", hint, "field-hint");
  help.id = "bulk-hint";
  field.append(textarea);
  return [field, help];
}

function openEditor(title, fields, onSubmit, submitLabel = "Save") {
  document.querySelector("#editor-title").textContent = title;
  editorFields.replaceChildren(...fields);
  editorSubmit.textContent = submitLabel;
  showFormError(editorForm, "");
  applyEditor = onSubmit;
  editor.showModal();
}

editorForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const result = applyEditor(new FormData(editorForm));
  if (typeof result === "string") {
    showFormError(editorForm, result);
    return;
  }
  editor.close();
  saveWorkspace(result.message, result.focusId);
  // When adding to a different category the original, still-visible button keeps focus.
  if (document.activeElement === document.body) {
    const heading = [...views].find((view) => !view.hidden).querySelector("h1");
    heading.focus();
  }
});

document.querySelector("#editor-cancel").addEventListener("click", () => editor.close());
editor.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    editor.close();
  }
});

function editSubject(type, subject) {
  openEditor(subject ? "Edit subject" : "Add subject", [
    inputField("Subject name", "name", subject?.name, "text", true),
    inputField("Subject code (optional)", "code", subject?.code),
    categoryField(type),
  ], (fields) => {
    const name = fields.get("name").trim();
    const code = fields.get("code").trim();
    const category = fields.get("type");
    if (!name) return "Enter a subject name.";

    if (subject) {
      // Changing academic details never recreates the syllabus or exam settings.
      subject.name = name;
      subject.code = code;
      subject.type = category;
    } else {
      workspace.subjects.push(makeSubject(name, code, category));
    }
    const categoryChanged = category !== type;
    return {
      message: categoryChanged
        ? `Subject saved in ${category === "theory" ? "Subjects" : "Practicals"}.`
        : "Subject saved.",
      focusId: subject && !categoryChanged ? `manage-subject-${subject.id}` : null,
    };
  }, subject ? "Save subject" : "Add subject");
}

function bulkSubjects(type) {
  openEditor("Add subjects in bulk", [
    categoryField(type),
    ...listField("Subject names", "One subject per line. To include a code, use Name | Code."),
  ], (fields) => {
    const names = parseSubjectLines(fields.get("entries"));
    if (!names.length || names.some(({ name }) => !name)) return "Enter a subject name on each non-blank line.";
    for (const { name, code } of names) {
      workspace.subjects.push(makeSubject(name, code, fields.get("type")));
    }
    return { message: `Subjects added: ${names.length}.` };
  }, "Add subjects");
}

function editUnit(subject, unit) {
  openEditor(unit ? "Rename unit" : "Add unit", [
    inputField("Unit name", "name", unit?.name, "text", true),
  ], (fields) => {
    const name = fields.get("name").trim();
    if (!name) return "Enter a unit name.";
    if (unit) unit.name = name;
    else subject.units.push(makeUnit(name));
    return {
      message: unit ? "Unit renamed." : "Unit added.",
      focusId: `manage-unit-${unit?.id || subject.units.at(-1).id}`,
    };
  }, unit ? "Save name" : "Add unit");
}

function bulkUnits(subject) {
  openEditor("Add units in bulk", listField("Unit names", "Enter one unit name per line."), (fields) => {
    const names = getLines(fields.get("entries"));
    if (!names.length) return "Enter at least one unit name.";
    subject.units.push(...names.map(makeUnit));
    return { message: `Units added: ${names.length}.`, focusId: `manage-subject-${subject.id}` };
  }, "Add units");
}

function editTopic(unit, topic) {
  const fields = [inputField("Topic name", "name", topic?.name, "text", true)];
  if (topic) {
    const [aliases, hint] = listField("Topic aliases (optional)", "Enter one keyword, phrase, or abbreviation per line. Aliases do not affect completion.");
    aliases.querySelector("textarea").required = false;
    aliases.querySelector("textarea").value = (topic.aliases || []).join("\n");
    fields.push(aliases, hint);
  }
  openEditor(topic ? "Edit topic and aliases" : "Add topic", [
    ...fields,
  ], (fields) => {
    const name = fields.get("name").trim();
    if (!name) return "Enter a topic name.";
    if (topic) {
      topic.name = name;
      const unique = new Map();
      for (const alias of getLines(fields.get("entries"))) {
        const key = normalizePaperText(alias);
        if (key && !unique.has(key)) unique.set(key, alias);
      }
      topic.aliases = [...unique.values()];
    }
    else unit.topics.push(makeTopic(name));
    return {
      message: topic ? "Topic renamed." : "Topic added.",
      focusId: `manage-topic-${topic?.id || unit.topics.at(-1).id}`,
    };
  }, topic ? "Save topic" : "Add topic");
}

function splitTopic(unit, topic) {
  openEditor("Split topic", [
    inputField("First topic", "first", topic.name, "text", true),
    inputField("Second topic", "second", "", "text", true),
    element("p", "Both topics keep the original completion status. Existing aliases and confirmed paper links stay on the first topic. You can reassign links in Previous Papers.", "field-hint"),
  ], (fields) => {
    const first = fields.get("first").trim();
    const second = fields.get("second").trim();
    if (!first || !second || normalizePaperText(first) === normalizePaperText(second)) {
      return "Enter two different topic names.";
    }
    topic.name = first;
    const newTopic = makeTopic(second);
    newTopic.complete = topic.complete;
    unit.topics.splice(unit.topics.indexOf(topic) + 1, 0, newTopic);
    return { message: "Topic split. Existing paper links stayed on the first topic.", focusId: `manage-topic-${topic.id}` };
  }, "Split topic");
}

function bulkTopics(unit) {
  openEditor("Add topics in bulk", listField("Topic names", "Enter one topic name per line."), (fields) => {
    const names = getLines(fields.get("entries"));
    if (!names.length) return "Enter at least one topic name.";
    unit.topics.push(...names.map(makeTopic));
    return { message: `Topics added: ${names.length}.`, focusId: `manage-unit-${unit.id}` };
  }, "Add topics");
}

function checkboxField(name, labelText, checked, value = "on") {
  const label = element("label", "", "choice");
  const input = element("input");
  input.type = "checkbox";
  input.name = name;
  input.value = value;
  input.checked = checked;
  label.append(input, element("span", labelText));
  return label;
}

function editExamSubject(subject, exam) {
  const settings = subject.exams[exam.key];
  const useDefault = checkboxField("useDefault",
    `Use the default scope (first ${exam.unitLimit} units)`, settings.includedUnitIds === null);
  const scope = element("fieldset");
  scope.append(element("legend", "Included units"));

  const includedIds = new Set(getExamUnits(subject, exam).map((unit) => unit.id));
  for (const unit of subject.units) {
    scope.append(checkboxField("units", unit.name, includedIds.has(unit.id), unit.id));
  }
  if (subject.units.length === 0) scope.append(element("p", "This subject has no units yet.", "field-hint"));

  const defaultBox = useDefault.querySelector("input");
  scope.disabled = defaultBox.checked;
  defaultBox.addEventListener("change", () => { scope.disabled = defaultBox.checked; });

  openEditor(`${exam.name} · ${subject.name}`, [
    inputField("Paper date (optional)", "date", settings.paperDate || "", "date"),
    inputField("Paper start time (optional)", "time", settings.startTime || "", "time"),
    useDefault,
    scope,
  ], (fields) => {
    const date = fields.get("date") || null;
    if (!isValidDate(date)) return "Enter a valid paper date or leave it blank.";
    settings.paperDate = date;
    settings.startTime = fields.get("time") || null;
    settings.includedUnitIds = fields.has("useDefault") ? null : fields.getAll("units");
    return { message: "Paper date and scope updated.", focusId: `${exam.id}-subject-${subject.id}` };
  });
}
