const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./helpers/load-scripts")();

function course() {
  const data = app.makeDemoWorkspace();
  const subject = data.subjects[0];
  data.subjects = [subject];
  data.papers = [];
  subject.exams.endSem.paperDate = app.planDate(2);
  const topics = ["BCNF", "Normal Forms", "Candidate Keys", "Functional Dependencies"].map(app.makeTopic);
  subject.units = [app.makeUnit("Design")];
  subject.units[0].topics = topics;
  const edges = app.suggestedSteps(topics);
  const choice = { id: subject.id, edges, assumed: null, pattern: null };
  const settings = { strategy: "score", mode: "scheduled", minutes: 45, days: 1, examKey: "endSem",
    choices: [choice], cover: false, depth: "standard" };
  function paper(topic, text = "Explain BCNF.") {
    const q = { ...app.newQuestion(), text, topicIds: [topic.id], marks: 8 };
    data.papers.push({ id: app.makeId(), subjectId: subject.id, examKey: "endSem", questions: [q],
      year: String(2020 + data.papers.length), academicSession: "Sample" });
    return q;
  }
  const make = (options = {}, previous) => app.makeStudyPlan(data, { ...settings, ...options }, previous);
  const live = plan => app.studySources(data, plan.settings).sources;
  return { data, subject, topics, choice, paper, make, live };
}

test("reverse syllabus and repeated questions respect confirmed prerequisite order", () => {
  const { paper, topics, make } = course();
  const q = paper(topics[0]);
  paper(topics[0]);
  const plan = make();
  assert.deepEqual(Array.from(plan.tasks, t => t.id), [...topics].reverse().map(t => t.id).concat(q.id));
  assert.match(plan.tasks[0].reason, /Required before studying Candidate Keys/);
  assert.match(plan.tasks.at(-1).reason, /2 papers/);
  assert.equal(plan.settings.days, 3);
  assert.ok(app.validStudyPlan(plan));
});

test("completed prerequisites drop out and incomplete links block premature practice", () => {
  const { data, paper, topics, make, live } = course();
  topics[3].complete = true;
  const q = paper(topics[0]);
  const plan = make({ minutes: 100 });
  assert.equal(plan.tasks[0].id, topics[2].id);
  assert.ok(!plan.tasks.some(t => t.id === topics[3].id));
  assert.equal(app.completeStudyTask(data, plan.tasks.at(-1), live(plan).get(q.id)), false);
});

test("cycles, including self loops, are rejected before scheduling or restore", () => {
  const { topics, choice, make } = course();
  choice.edges.push({ before: topics[0].id, after: topics[3].id });
  assert.throws(() => app.learningOrder(topics.map(t => t.id), choice.edges), /Circular/);
  assert.throws(() => make());
  assert.equal(app.validStudyEdges([{ before: "x", after: "x" }]), false);
});

test("unconfirmed suggestions leave syllabus order intact, ambiguous names give no link", () => {
  const { choice, make, topics } = course();
  choice.edges = [];
  assert.deepEqual(Array.from(make({ strategy: "learn" }).tasks, t => t.id), topics.map(t => t.id));
  const stack = ["Arrays", "Stack Fundamentals", "Stack Operations", "Expression Evaluation"].map(app.makeTopic);
  assert.equal(app.suggestedSteps(stack).length, 3);
  assert.equal(app.suggestedSteps([...stack, app.makeTopic("Stack Fundamentals")]).length, 1);
});

test("learning, scoring and recall choose different first steps", () => {
  const { data, subject, choice, topics, make, paper } = course();
  choice.edges = [];
  const practice = paper(topics[2]);
  paper(topics[2]);
  const recall = paper(topics[1], "Explain key constraints.");
  topics[1].complete = true;
  const group = app.buildQuestionBank(data, subject, "endSem").groups.find(g => g.ids.includes(recall.id));
  app.storePreparation(data, { ...group.preparation, status: "Prepared" });
  assert.equal(make({ strategy: "learn" }).tasks[0].id, topics[0].id);
  const scored = make();
  assert.equal(scored.tasks[0].id, topics[2].id);
  assert.equal(scored.tasks[1].id, practice.id);
  assert.equal(make({ strategy: "revise" }).tasks[0].id, recall.id);
  app.storePreparation(data, { ...group.preparation, status: "Needs Revision" });
  assert.match(make({ strategy: "revise" }).tasks[0].reason, /marked this for revision/);
});

test("adaptive planning keeps spent minutes and edits without bypassing a foundation", () => {
  const { data, make, live, topics } = course();
  const old = make();
  const first = old.tasks[0], third = old.tasks[2];
  assert.ok(app.editStudyTask(old, third, 10, third.date, live(old).get(third.id)));
  assert.ok(app.completeStudyTask(data, first, live(old).get(first.id)));
  const next = make({}, old);
  assert.equal(next.tasks[0].done, true);
  assert.equal(next.tasks[1].id, topics[2].id);
  assert.equal(next.tasks[2].minutes, 10);
  assert.equal(app.dayMinutes(next.tasks, app.planDate()), 40);
  next.omitted.push(topics[2].id);
  const hidden = make({}, next);
  assert.equal(hidden.tasks.find(t => t.id === third.id).date, null);
  assert.ok(!hidden.tasks.some(t => t.id === topics[0].id));
});

test("exam cutoff and session budgets never let an advanced task skip its prerequisite", () => {
  const { subject, data, make, topics, paper } = course();
  paper(topics[0]);
  subject.exams.endSem.paperDate = app.planDate();
  assert.equal(make({ minutes: 15 }).tasks.length, 1);
  subject.exams.endSem.paperDate = null;
  data.exams.endSem.startDate = app.planDate(4);
  assert.equal(make().settings.days, 5);
  assert.equal(make({ mode: "last" }).settings.days, 1);
  data.exams.endSem.startDate = null;
  assert.equal(make().settings.days, 1);
});

test("both university presets validate, survive JSON and never change scope", () => {
  const { subject, choice, data, make } = course();
  for (const key of ["midSem", "endSem"]) {
    const pattern = app.universityPattern(key, subject.units);
    assert.equal(pattern.mains * pattern.marks, key === "midSem" ? 60 : 100);
    assert.ok(app.validPattern(pattern));
    assert.equal(pattern.short * pattern.shortMarks + pattern.attempt * pattern.longMarks, 20);
    assert.equal(subject.exams[key].includedUnitIds, null);
    choice.pattern = pattern;
  }
  data.studyPreferences = [{ ...choice, examKey: "endSem" }];
  data.studyPlan = make();
  assert.ok(app.isValidWorkspace(JSON.parse(JSON.stringify(data))));
  data.studyPreferences[0].edges = [{ before: "a", after: "a" }];
  assert.equal(app.isValidWorkspace(data), false);
});

test("reopening a prerequisite keeps the first session and reserves its minutes", () => {
  const { data, make, topics, live } = course();
  const plan = make();
  app.completeStudyTask(data, plan.tasks[0], live(plan).get(topics[3].id));
  topics[3].complete = false;
  const next = make({}, plan);
  assert.equal(next.tasks[0].done, true);
  assert.equal(next.tasks[1].id, topics[3].id);
  assert.equal(next.tasks[1].done, false);
  assert.equal(app.dayMinutes(next.tasks, app.planDate()), 45);
  assert.ok(app.validStudyPlan(next));
  next.tasks.push({ ...next.tasks[1], date: null });
  assert.equal(app.validStudyPlan(next), false);
});

test("marking a prepared question for revision schedules a new attempt within budget", () => {
  const { data, subject, make, topics, paper, live } = course();
  topics.forEach(t => { t.complete = true; });
  const q = paper(topics[0]);
  const plan = make();
  app.completeStudyTask(data, plan.tasks[0], live(plan).get(q.id));
  const record = app.buildQuestionBank(data, subject, "endSem").groups[0].preparation;
  app.storePreparation(data, { ...record, status: "Needs Revision" });
  const next = make({ strategy: "revise" }, plan);
  assert.equal(next.tasks[0].done, true);
  assert.equal(next.tasks[1].initial, "Needs Revision");
  assert.equal(next.tasks[1].date, app.planDate(1));
  assert.ok(app.isValidWorkspace({ ...data, studyPlan: next }));
});

test("a completed intermediate topic passes earlier gaps to BCNF under every strategy", () => {
  const { make, topics, paper, live } = course();
  topics[1].complete = true;
  const q = paper(topics[0]);
  for (const strategy of ["learn", "score", "revise"]) {
    const plan = make({ strategy, minutes: 100, cover: true });
    assert.deepEqual(Array.from(plan.tasks, t => t.id), [topics[3].id, topics[2].id, topics[0].id, q.id]);
    assert.equal(live(plan).get(topics[0].id).requires[0].id, topics[2].id);
  }
  topics[0].complete = true;
  const plan = make({ minutes: 100 });
  assert.equal(live(plan).get(q.id).requires[0].id, topics[2].id);
});

test("narrowing scope cannot silently bypass a saved incomplete prerequisite", () => {
  const { make, topics, subject } = course();
  const excluded = app.makeUnit("Earlier unit");
  excluded.topics.push(topics.pop());
  subject.units.push(excluded);
  subject.exams.endSem.includedUnitIds = [subject.units[0].id];
  const plan = make();
  assert.equal(plan.tasks.length, 0);
  assert.match(plan.warnings.join(" "), /outside/);
  excluded.topics[0].complete = true;
  assert.equal(make().tasks.length, 3);
});

test("two study sessions retain the five underlying steps, source links and exact time", () => {
  const { make, topics, paper, live, data } = course();
  const q = paper(topics[0]);
  const plan = make({ minutes: 120 });
  const sources = live(plan);
  const saved = JSON.stringify(plan);
  const day = app.studySessions(plan, sources).days[0];
  assert.equal(JSON.stringify(plan), saved);
  assert.equal(day.sessions.length, 2);
  const [foundation, practice] = day.sessions;
  assert.equal(foundation.phase, "Foundation");
  assert.equal(foundation.minutes, 45);
  assert.match(foundation.objective, /BCNF/);
  assert.equal(practice.phase, "Learn → Practise");
  assert.equal(practice.minutes, 40);
  assert.equal(practice.practice.has(sources.get(q.id)), true);
  assert.equal(day.minutes, 85);
  assert.deepEqual(day.sessions.flatMap(s => s.items.map(i => i.task)), plan.tasks);
  app.completeStudyTask(data, plan.tasks[0], sources.get(topics[3].id));
  const updated = make({ minutes: 120 }, plan);
  const first = app.studySessions(updated, live(updated)).days[0].sessions[0];
  assert.equal(first.done, 1);
  assert.equal(first.items.length, 3);
});

test("unit and subject boundaries, adjusted durations and manual order survive grouping", () => {
  const { subject, data, choice, make, live } = course();
  choice.edges = [];
  const extra = app.makeUnit("Second");
  extra.topics = [app.makeTopic("Another concept")];
  subject.units.push(extra);
  const other = app.makeSubject("Other", "", "theory");
  other.units[0].topics.push(app.makeTopic("Other concept"));
  data.subjects.push(other);
  const plan = make({ minutes: 180, choices: [choice, { ...choice, id: other.id }] });
  const sources = live(plan);
  assert.ok(app.reorderStudyTask(plan, plan.tasks[0], 1));
  const edited = plan.tasks[0];
  assert.ok(app.editStudyTask(plan, edited, 70, edited.date, sources.get(edited.id)));
  const day = app.studySessions(plan, sources).days[0];
  assert.equal(day.sessions[0].minutes, 70);
  assert.equal(day.sessions[0].items[0].task, edited);
  for (const session of day.sessions) {
    assert.ok(session.items.every(i => i.task.subjectId === session.subjectId && i.task.unit === session.unit));
  }
  assert.equal(day.minutes, app.dayMinutes(plan.tasks, day.date));
});

test("revision can start directly with recall, without a forced foundation session", () => {
  const { make, topics, paper, live, data, subject } = course();
  topics.forEach(t => { t.complete = true; });
  paper(topics[0]);
  const group = app.buildQuestionBank(data, subject, "endSem").groups[0];
  app.storePreparation(data, { ...group.preparation, status: "Prepared" });
  const plan = make({ strategy: "revise", mode: "last" });
  const [session] = app.studySessions(plan, live(plan)).days[0].sessions;
  assert.equal(session.phase, "Revise");
  assert.equal(session.done, 0);
  assert.match(session.title, /BCNF/);
});

test("practice outside the budget stays linked without becoming scheduled work", () => {
  const { make, topics, paper, live } = course();
  const q = paper(topics[0]);
  const plan = make({ mode: "last", minutes: 36 });
  const sources = live(plan);
  const view = app.studySessions(plan, sources);
  assert.equal(view.days[0].minutes, 36);
  assert.equal(view.days[0].sessions.at(-1).practice.has(sources.get(q.id)), true);
  assert.equal(view.pending.length, 1);
  assert.equal(view.pending[0].source.id, q.id);
  assert.equal(plan.tasks.length, 4);
});

test("setting aside a prerequisite also sets aside dependent practice, preserving edits", () => {
  const { make, topics, paper, live } = course();
  paper(topics[0]);
  const plan = make({ minutes: 120 });
  const sources = live(plan);
  const first = plan.tasks[0], last = plan.tasks.at(-1);
  app.editStudyTask(plan, last, 11, last.date, sources.get(last.id));
  app.editStudyTask(plan, first, 13, null, sources.get(first.id));
  const view = app.studySessions(plan, sources);
  assert.equal(view.days.length, 0);
  assert.equal(view.aside.length, 5);
  assert.equal(view.pending.length, 0);
  const restored = make({ minutes: 120 }, plan);
  assert.equal(restored.tasks.at(-1).minutes, 11);
  assert.equal(restored.tasks[0].minutes, 13);
});

test("unscheduled topics are counted once and repeated warnings become one summary", () => {
  const { make, live } = course();
  const plan = make({ mode: "last", minutes: 9 });
  const view = app.studySessions(plan, live(plan));
  assert.equal(view.pending.length, 3);
  assert.equal(view.pending[0].source.kind, "topic");
  const summary = app.planningSummary(view, ["A has no date.", "B has no date.", "No units.", "No units."]);
  assert.equal(summary, "check exam dates · check unit coverage");
});

test("optional local start times validate and only full minutes before a paper count", () => {
  const { data, subject } = course();
  const now = new Date(2027, 2, 2, 9, 0, 15);
  assert.equal(app.minutesToPaper("2027-03-02", "09:30", now), 29);
  assert.equal(app.minutesToPaper("2027-03-02", "09:00", now), 0);
  assert.equal(app.minutesToPaper("2027-03-03", "01:00", now), 60);
  data.exams.endSem.startTime = "12:00";
  subject.exams.endSem.startTime = "09:15";
  assert.ok(app.isValidWorkspace(JSON.parse(JSON.stringify(data))));
  subject.exams.endSem.startTime = "24:01";
  assert.equal(app.isValidWorkspace(data), false);
});

test("scheduled paper times cap cumulative tasks and changing dates preserves completed sessions", () => {
  const { data, subject, make, live } = course();
  const paper = subject.exams.endSem;
  const old = make();
  app.completeStudyTask(data, old.tasks[0], live(old).get(old.tasks[0].id));
  paper.paperDate = app.planDate();
  paper.startTime = "00:00";
  assert.ok(app.studyClockExpired(data, old));
  const closed = make({}, old);
  assert.equal(closed.tasks.length, 1);
  assert.equal(closed.tasks[0].done, true);
  paper.paperDate = app.planDate(1);
  paper.startTime = "00:16";
  const moved = make({minutes: 30}, closed);
  assert.equal(app.dayMinutes(moved.tasks, paper.paperDate), 15);
});

test("new papers enter a live plan and prepared work never becomes pending practice", () => {
  const { data, subject, topics, paper, make } = course();
  topics.forEach(t => { t.complete = true; });
  const old = make();
  const question = paper(topics[0]);
  const plan = make({}, old);
  assert.equal(plan.tasks[0].id, question.id);
  plan.tasks[0].pinned = true;
  plan.tasks[0].date = null;
  const [group] = app.buildQuestionBank(data, subject, "endSem").groups;
  app.storePreparation(data, { ...group.preparation, status: "Prepared" });
  assert.equal(make({}, plan).tasks.length, 0);
  assert.equal(make({ strategy: "revise" }, plan).tasks[0].initial, "Prepared");
});
