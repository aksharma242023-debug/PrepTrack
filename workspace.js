const storageKey = "preptrack.workspace";
const dataVersion = 1;
const exams = [
  { key: "midSem", id: "mid-sem", name: "Mid-Sem", unitLimit: 3 },
  { key: "endSem", id: "end-sem", name: "End-Sem", unitLimit: 5 },
];

function quantity(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function makeId() {
  // A random ID stays the same when an item is renamed or moved in a list.
  return Array.from(crypto.getRandomValues(new Uint32Array(4)),
    (part) => part.toString(16).padStart(8, "0")).join("");
}

function makeUnit(name) {
  return { id: makeId(), name, topics: [] };
}

function makeTopic(name) {
  return { id: makeId(), name, complete: false };
}

function makeSubject(name, code, type) {
  const units = [];
  if (type === "theory") {
    for (let number = 1; number <= 5; number += 1) {
      units.push(makeUnit(`Unit ${number}`));
    }
  }

  return {
    id: makeId(), name, code, type, units,
    exams: {
      midSem: { paperDate: null, includedUnitIds: null },
      endSem: { paperDate: null, includedUnitIds: null },
    },
  };
}

function makeWorkspace(student, examDates, subjects) {
  return {
    version: dataVersion, student, subjects,
    exams: {
      midSem: { startDate: examDates.midSem },
      endSem: { startDate: examDates.endSem },
    },
  };
}

// Each non-blank line is one entry. Only subject lists use the optional "| code".
function getLines(text) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function parseSubjectLines(text) {
  return getLines(text).map((line) => {
    const separator = line.indexOf("|");
    if (separator === -1) return { name: line, code: "" };
    return {
      name: line.slice(0, separator).trim(),
      code: line.slice(separator + 1).trim(),
    };
  });
}

function isValidDate(value) {
  if (value === null) return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasText(value) {
  return typeof value === "string" && value.trim() !== "";
}

function validStartTime(value) {
  return value == null || (typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value));
}

function isValidWorkspace(data) {
  if (!isObject(data) || data.version !== dataVersion) return false;
  const { student, subjects } = data;
  if (!isObject(student) || !Array.isArray(subjects) || !isObject(data.exams)) return false;
  if (typeof student.name !== "string" ||
      ![student.programme, student.semester, student.academicSession].every(hasText)) return false;
  if (!exams.every(({ key }) => isObject(data.exams[key]) &&
    isValidDate(data.exams[key].startDate) && validStartTime(data.exams[key].startTime))) return false;

  const ids = new Set();
  function validNamedItem(item) {
    if (!isObject(item) || !hasText(item.id) || !hasText(item.name) || ids.has(item.id)) {
      return false;
    }
    ids.add(item.id);
    return true;
  }

  for (const subject of subjects) {
    if (!validNamedItem(subject) || typeof subject.code !== "string" ||
        !["theory", "practical"].includes(subject.type) || !Array.isArray(subject.units) ||
        !isObject(subject.exams)) return false;

    for (const { key } of exams) {
      const settings = subject.exams[key];
      if (!isObject(settings) || !isValidDate(settings.paperDate) || !validStartTime(settings.startTime)) return false;
      const scope = settings.includedUnitIds;
      if (scope !== null && (!Array.isArray(scope) || !scope.every(hasText))) return false;
    }

    for (const unit of subject.units) {
      if (!validNamedItem(unit) || !Array.isArray(unit.topics)) return false;
      for (const topic of unit.topics) {
        if (!validNamedItem(topic) || typeof topic.complete !== "boolean") return false;
        if (topic.aliases !== undefined && (!Array.isArray(topic.aliases) || !topic.aliases.every(hasText))) return false;
      }
    }
  }
  if (data.studyPreferences !== undefined && !validStudyPreferences(data.studyPreferences)) return false;
  if (data.studyPlan !== undefined && !validStudyPlan(data.studyPlan)) return false;
  if (data.preparation !== undefined && !validPreparation(data.preparation)) return false;
  if (data.papers !== undefined) {
    if (!Array.isArray(data.papers) || !data.papers.every(validPaper)) return false;
    for (const paper of data.papers) {
      for (const id of [paper.id, ...paper.questions.map((question) => question.id)]) {
        if (ids.has(id)) return false;
        ids.add(id);
      }
    }
  }
  return true;
}

function pruneExamScopes(subject) {
  const validIds = new Set(subject.units.map((unit) => unit.id));
  for (const { key } of exams) {
    const settings = subject.exams[key];
    if (settings.includedUnitIds !== null) {
      settings.includedUnitIds = [...new Set(settings.includedUnitIds)]
        .filter((id) => validIds.has(id));
    }
  }
}

function loadWorkspace() {
  let saved;
  try {
    saved = localStorage.getItem(storageKey);
  } catch {
    return { data: null, message: "Browser storage is unavailable. Changes may not survive a refresh." };
  }
  if (saved === null) return { data: null, message: "" };

  try {
    const data = JSON.parse(saved);
    if (isValidWorkspace(data)) {
      data.subjects.forEach(pruneExamScopes);
      prunePaperLinks(data);
      return { data, message: "" };
    }
  } catch {
    // Leave an unreadable value untouched until the user chooses to start over.
  }
  return {
    data: null,
    unreadable: true,
    message: "The saved workspace could not be read. Creating a new workspace will replace it.",
  };
}

function getExamUnits(subject, exam) {
  const scope = subject.exams[exam.key].includedUnitIds;
  return scope === null
    ? subject.units.slice(0, exam.unitLimit)
    : subject.units.filter((unit) => scope.includes(unit.id));
}

function getProgress(units) {
  const topics = units.flatMap((unit) => unit.topics);
  const completed = topics.filter((topic) => topic.complete).length;
  const total = topics.length;
  const percentage = total === 0 ? null : Math.round(completed * 100 / total);
  return { completed, total, percentage };
}

const millisecondsPerDay = 24 * 60 * 60 * 1000;

function todayAtUtcMidnight() {
  const today = new Date();
  return Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
}

function daysUntil(examDate) {
  // Compare calendar dates, not elapsed hours, so daylight saving cannot shift the count.
  return (Date.parse(examDate) - todayAtUtcMidnight()) / millisecondsPerDay;
}

function getCountdown(examDate) {
  if (examDate === null) return "Date not announced";
  const days = daysUntil(examDate);
  if (days < 0) return "Exam date passed";
  if (days === 0) return "Exam today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

// Paper times are local wall-clock times. Untimed dates retain the full daily budget.
function minutesToPaper(date, time, now = new Date()) {
  if (!date || !time) return Infinity;
  const start = new Date(date + "T" + time);
  const midnight = new Date(start);
  midnight.setHours(0, 0, 0, 0);
  return Math.max(0, Math.floor((start - Math.max(now, midnight)) / 60000));
}

function getUpcoming(workspace) {
  const entries = [];
  for (const exam of exams) {
    const date = workspace.exams[exam.key].startDate;
    if (date) entries.push({ date, time: workspace.exams[exam.key].startTime, name: `${exam.name} starts` });
    for (const subject of workspace.subjects) {
      const paperDate = subject.exams[exam.key].paperDate;
      if (paperDate) entries.push({ date: paperDate, time: subject.exams[exam.key].startTime, name: `${subject.name} · ${exam.name}` });
    }
  }
  return entries.filter(entry => daysUntil(entry.date) >= 0 && minutesToPaper(entry.date, entry.time) > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || "24:00").localeCompare(b.time || "24:00"));
}

function makeDemoWorkspace() {
  function demoDate(daysAhead) {
    return new Date(todayAtUtcMidnight() + daysAhead * millisecondsPerDay).toISOString().slice(0, 10);
  }

  const structures = makeSubject("Data Structures", "CS201", "theory");
  const maths = makeSubject("Discrete Mathematics", "CS202", "theory");
  const lab = makeSubject("Programming Lab", "CSL201", "practical");
  structures.units[0].name = "Linear data structures";
  structures.units[0].topics = [makeTopic("Arrays"), makeTopic("Linked lists")];
  structures.units[0].topics[0].complete = true;
  structures.units[3].topics.push(makeTopic("Graph traversal"));
  maths.units[0].topics.push(makeTopic("Logic and proofs"));
  lab.units.push(makeUnit("Lab exercises"));
  lab.units[0].topics.push(makeTopic("Implement a stack"));
  structures.exams.midSem.paperDate = demoDate(15);
  maths.exams.midSem.paperDate = demoDate(17);
  lab.exams.endSem.paperDate = demoDate(62);

  return makeWorkspace(
    { name: "", programme: "Computer Science", semester: "3", academicSession: "Demo session" },
    { midSem: demoDate(14), endSem: demoDate(60) },
    [structures, maths, lab],
  );
}
