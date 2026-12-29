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
