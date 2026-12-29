// Each subject has one ordered syllabus. Both exam panels read from these same units.
const subjects = [
  {
    code: "CS201",
    name: "Data Structures",
    units: [
      { title: "Arrays and linked lists", complete: true },
      { title: "Stacks and queues", complete: true },
      { title: "Trees and heaps", complete: false },
      { title: "Graphs", complete: false },
      { title: "Searching and sorting", complete: false },
    ],
  },
  {
    code: "CS202",
    name: "Discrete Mathematics",
    units: [
      { title: "Logic and proofs", complete: true },
      { title: "Sets and relations", complete: true },
      { title: "Counting principles", complete: true },
      { title: "Graph theory", complete: true },
      { title: "Boolean algebra", complete: false },
    ],
  },
  {
    code: "CS203",
    name: "Computer Organisation",
    units: [
      { title: "Data representation", complete: true },
      { title: "Digital logic", complete: false },
      { title: "Processor organisation", complete: false },
      { title: "Memory hierarchy", complete: false },
      { title: "Input and output", complete: false },
    ],
  },
  {
    code: "CS204",
    name: "Object-Oriented Programming",
    units: [
      { title: "Classes and objects", complete: true },
      { title: "Inheritance", complete: true },
      { title: "Polymorphism", complete: false },
      { title: "Exception handling", complete: false },
      { title: "Collections", complete: false },
    ],
  },
];

// These are fictional exam dates, written as YYYY-MM-DD.
const exams = [
  { id: "mid-sem", name: "Mid-Sem", date: "2027-02-15", unitLimit: 3 },
  { id: "end-sem", name: "End-Sem", date: "2027-04-19", unitLimit: 5 },
];

const views = [...document.querySelectorAll("main > section")];
const navLinks = document.querySelectorAll(".site-nav a");
const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "long",
  timeZone: "UTC",
});

function getCountdown(examDate) {
  const today = new Date();
  // Compare calendar dates at UTC midnight so time zones and daylight saving
  // do not make one calendar day look shorter or longer than 24 hours.
  const todayAtMidnight = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const examAtMidnight = new Date(examDate).getTime();
  const millisecondsPerDay = 24 * 60 * 60 * 1000;
  const daysLeft = (examAtMidnight - todayAtMidnight) / millisecondsPerDay;

  if (daysLeft < 0) return "Exam date passed";
  if (daysLeft === 0) return "Exam today";
  if (daysLeft === 1) return "1 day left";
  return `${daysLeft} days left`;
}

function getProgress(units) {
  const completed = units.filter((unit) => unit.complete).length;
  const total = units.length;
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

  return { completed, total, percentage };
}

function renderExamStats(container, exam, progress) {
  const stats = document.querySelector("#exam-stats-template").content.cloneNode(true);
  stats.querySelector(".countdown-label").textContent = getCountdown(exam.date);

  const date = stats.querySelector("time");
  date.dateTime = exam.date;
  date.textContent = dateFormat.format(new Date(exam.date));

  stats.querySelector(".percentage").textContent = `${progress.percentage}%`;
  stats.querySelector(".unit-count").textContent =
    `${progress.completed} of ${progress.total} units complete`;

  const progressBar = stats.querySelector("progress");
  progressBar.value = progress.percentage;
  progressBar.setAttribute("aria-label", `${exam.name} syllabus progress`);
  container.append(stats);
}

function renderExam(exam) {
  const summary = document.getElementById(`${exam.id}-summary`);
  const panel = document.getElementById(exam.id);
  const syllabusList = panel.querySelector(".syllabus-list");
  const subjectTemplate = document.querySelector("#syllabus-subject-template");
  const unitTemplate = document.querySelector("#unit-row-template");
  const examUnits = [];

  for (const subject of subjects) {
    // slice() selects the exam scope without changing the original syllabus.
    const units = subject.units.slice(0, exam.unitLimit);
    examUnits.push(...units);

    const subjectRow = subjectTemplate.content.cloneNode(true);
    const progress = getProgress(units);
    subjectRow.querySelector(".subject-name").textContent = subject.name;
    subjectRow.querySelector(".unit-count").textContent =
      `${progress.completed} of ${progress.total} complete`;

    const unitList = subjectRow.querySelector(".unit-list");
    units.forEach((unit, index) => {
      const row = unitTemplate.content.cloneNode(true);
      row.querySelector(".unit-title").textContent = `Unit ${index + 1}: ${unit.title}`;
      const status = row.querySelector(".unit-status");
      status.textContent = unit.complete ? "Complete" : "Not complete";
      status.classList.toggle("is-complete", unit.complete);
      unitList.append(row);
    });

    syllabusList.append(subjectRow);
  }

  const progress = getProgress(examUnits);
  for (const container of [summary, panel]) {
    container.querySelector(".scope").textContent = `Units 1–${exam.unitLimit} per subject`;
    renderExamStats(container.querySelector(".exam-stats"), exam, progress);
  }
}

function renderSubjects(list) {
  const template = document.querySelector("#subject-row-template");

  for (const subject of subjects) {
    const row = template.content.cloneNode(true);
    row.querySelector(".subject-code").textContent = subject.code;
    row.querySelector(".subject-name").textContent = subject.name;
    row.querySelector(".unit-count").textContent = `${subject.units.length} units`;
    list.append(row);
  }
}

function showView(moveFocus) {
  // Use the part of the URL after "#" so links and browser Back/Forward work.
  const viewId = window.location.hash.slice(1);
  const activeView = views.find((view) => view.id === viewId) || views[0];

  for (const view of views) {
    view.hidden = view !== activeView;
  }

  for (const link of navLinks) {
    if (link.hash === `#${activeView.id}`) {
      link.setAttribute("aria-current", "page");
      document.title = `${link.textContent} | PrepTrack`;
    } else {
      link.removeAttribute("aria-current");
    }
  }

  if (moveFocus) {
    activeView.querySelector("h1").focus();
  }
}

for (const exam of exams) {
  renderExam(exam);
}
renderSubjects(document.querySelector("#dashboard-subjects"));
renderSubjects(document.querySelector("#semester-subjects"));
showView(false);

window.addEventListener("hashchange", () => showView(true));
document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  document.querySelector("#main-content").focus();
});
