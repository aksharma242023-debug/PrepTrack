const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./helpers/load-scripts")();

function fixture() {
  const data = app.makeDemoWorkspace();
  const [a, b] = data.subjects;
  for (const s of [a, b]) {
    for (const u of s.units) u.topics = [app.makeTopic(u.name + " concept")];
  }
  data.papers = [];
  const choice = s => ({ id: s.id, assumed: null, pattern: null });
  const settings = { choices: [choice(a)], minutes: 60, days: 1, mode: "scheduled",
    cover: false, depth: "standard", examKey: "endSem" };
  function paper(unit, text = "Explain search trees.", marks = 8, subject = a) {
    const q = { ...app.newQuestion(), text, marks, number: "5", topicIds: unit ? [unit.topics[0].id] : [] };
    data.papers.push({ id: app.makeId(), subjectId: subject.id, examKey: "endSem",
      year: String(2020 + data.papers.length), academicSession: "Test", questions: [q] });
    return q;
  }
  function prepare(q, status, minutes = null) {
    const group = app.buildQuestionBank(data, a, "endSem").groups.find(g => g.ids.includes(q.id));
    app.storePreparation(data, { ...group.preparation, status, minutes, notes: "Outline" });
  }
  const make = (changes = {}, old) => app.makeStudyPlan(data, { ...settings, ...changes }, old);
  const live = plan => app.studySources(data, plan.settings).sources;
  return { data, a, b, paper, choice, prepare, make, settings, live };
}

test("last-minute presets and custom budgets use actual questions and never overspend", () => {
  const { a, make, paper } = fixture();
  const q = paper(a.units[0]);
  for (const minutes of [30, 60, 120, 180, 360, 17]) {
    const plan = make({ mode: "last", minutes });
    assert.equal(plan.tasks[0].id, q.id);
    assert.ok(plan.tasks.every(t => t.date === app.planDate()));
    assert.ok(app.dayMinutes(plan.tasks, app.planDate()) <= minutes);
    assert.ok(app.validStudyPlan(plan));
  }
});

test("multiple subjects respect real dates over assumptions, even with no PYQs", () => {
  const { a, b, choice, make } = fixture();
  b.exams.endSem.paperDate = app.planDate();
  const plan = make({ choices: [choice(a), { ...choice(b), assumed: app.planDate(5) }], days: 5, minutes: 30 });
  assert.equal(plan.tasks[0].subjectId, b.id);
  assert.ok(plan.tasks.some(t => t.subjectId === a.id));
  assert.ok(plan.tasks.every(t => t.subjectId !== b.id || t.date === app.planDate()));
  assert.ok(plan.tasks.every(t => t.reason.includes("no linked PYQ")));
  assert.ok(app.validStudyPlan(plan));
});

test("unannounced dates use the chosen horizon and assumed dates never change the schedule", () => {
  const { a, make, choice } = fixture();
  assert.equal(make({ days: 3, minutes: 15 }).tasks.length, 3);
  assert.equal(make({ days: 3, minutes: 15, choices: [{ ...choice(a), assumed: app.planDate() }] }).tasks.length, 1);
  assert.equal(a.exams.endSem.paperDate, null);
  a.exams.endSem.paperDate = app.planDate(-1);
  assert.equal(make().tasks.length, 0);
});

test("scope excludes unrelated units and papers, unknown units never follow question numbers", () => {
  const { a, make, paper } = fixture();
  paper(a.units[0]);
  const q = paper(null, "Explain indexing.");
  a.exams.endSem.includedUnitIds = [a.units[4].id];
  const plan = make();
  assert.equal(plan.tasks.length, 2);
  assert.equal(plan.tasks.find(t => t.id === q.id).unit, "Unit unconfirmed");
  assert.equal(make({ examKey: "midSem" }).tasks.length, 3);
  a.exams.endSem.includedUnitIds = [];
  assert.equal(make().tasks.length, 0);
});

test("revision status, repeated papers and higher marks affect priority", () => {
  const { a, make, paper, prepare } = fixture();
  paper(a.units[0], "Explain graphs.", 2);
  const repeat = paper(a.units[0]);
  paper(a.units[0]);
  const revise = paper(a.units[1], "Explain traversal.", 8);
  assert.equal(make().tasks[0].id, repeat.id);
  prepare(revise, "Needs Revision");
  assert.equal(make({ mode: "last" }).tasks[0].id, revise.id);
  prepare(revise, "Prepared");
  assert.ok(!make().tasks.some(t => t.id === revise.id));
  const recall = make({ mode: "last", minutes: 180 }).tasks.find(t => t.id === revise.id);
  assert.equal(app.studyFinished(recall, { status: "Prepared" }), false);
});

test("cover every unit reserves viable tasks instead of spending all time in a repeated unit", () => {
  const { a, make, paper } = fixture();
  for (let i = 0; i < 10; i++) paper(a.units[0], "Question " + i);
  const plan = make({ cover: true, minutes: 75 });
  assert.equal(new Set(plan.tasks.map(t => t.unit)).size, 5);
  assert.equal(app.dayMinutes(plan.tasks, app.planDate()), 75);
  assert.equal(new Set(make({ cover: true, minutes: 180 }).tasks.map(t => t.unit)).size, 5);
});

test("confirmed custom pattern balances according to unit marks and rejects impossible choices", () => {
  const { a, make, choice, paper } = fixture();
  a.exams.endSem.includedUnitIds = a.units.slice(0, 2).map(u => u.id);
  for (const u of a.units.slice(0, 2)) {
    for (let i = 0; i < 4; i++) paper(u, u.name + " question " + i, 6);
  }
  const pattern = { mains: 2, marks: 12, short: 0, shortMarks: 0, offered: 4, attempt: 2, longMarks: 6,
    weights: [{ id: a.units[0].id, marks: 6 }, { id: a.units[1].id, marks: 18 }] };
  const choices = [{ ...choice(a), pattern }];
  const plan = make({ choices });
  assert.equal(plan.tasks.filter(t => t.unit === a.units[1].name).length, 3);
  assert.match(plan.tasks[0].reason, /Fits pattern/);
  pattern.attempt = 5;
  assert.throws(() => make({ choices }));
});

test("insufficient time warns without shrinking a personal estimate or inventing work", () => {
  const { a, make, paper, prepare } = fixture();
  prepare(paper(a.units[0]), "In Progress", 55);
  const plan = make({ minutes: 5, cover: true });
  assert.equal(plan.tasks.length, 0);
  assert.match(plan.warnings.join(" "), /Insufficient time/);
});

test("completing a grouped question preserves notes, updates Must-Do and leaves the topic alone", () => {
  const { data, a, make, paper, prepare, live } = fixture();
  const q = paper(a.units[0]);
  paper(a.units[0]);
  prepare(q, "Needs Revision");
  const plan = make();
  const task = plan.tasks[0];
  assert.ok(app.completeStudyTask(data, task, live(plan).get(q.id)));
  assert.equal(data.preparation[0].status, "Prepared");
  assert.equal(data.preparation[0].notes, "Outline");
  assert.equal(data.preparation[0].questionIds.length, 2);
  assert.equal(a.units[0].topics[0].complete, false);
  assert.equal(make({}, plan).tasks.filter(t => t.done).length, 1);
});

test("topic completion updates exactly one topic and no questions", () => {
  const { data, a, make, live, paper } = fixture();
  paper(a.units[0]);
  const plan = make();
  const t = plan.tasks.find(t => t.kind === "topic");
  app.completeStudyTask(data, t, live(plan).get(t.id));
  assert.equal(app.getProgress(a.units).completed, 1);
  assert.equal(data.preparation, undefined);
});

test("edits, order, removals and completed history survive rescheduling with a smaller budget", () => {
  const { make, live } = fixture();
  const plan = make();
  const [first, second, third, fourth] = plan.tasks;
  assert.equal(app.editStudyTask(plan, first, 16, first.date, live(plan).get(first.id)), false);
  assert.ok(app.editStudyTask(plan, first, 10, first.date, live(plan).get(first.id)));
  assert.ok(app.reorderStudyTask(plan, first, 1));
  plan.omitted.push(third.id);
  plan.tasks.splice(2, 1);
  fourth.done = true;
  fourth.date = app.planDate(-1);
  const next = make({ minutes: 20 }, plan);
  assert.equal(next.history.length, 1);
  assert.equal(next.tasks[0].id, second.id);
  assert.equal(next.tasks[1].minutes, 10);
  assert.equal(next.tasks[1].date, null);
  const expanded = make({ minutes: 120 }, next);
  assert.equal(expanded.tasks[1].date, app.planDate());
  assert.ok(!expanded.tasks.some(t => t.id === third.id));
  assert.ok(app.validStudyPlan(expanded));
});

test("moving a task respects the daily cap, exam cutoff and plan window", () => {
  const { a, make, live } = fixture();
  a.exams.endSem.paperDate = app.planDate(1);
  const plan = make({ days: 4, minutes: 60 });
  const task = plan.tasks[0], s = live(plan).get(task.id);
  assert.equal(app.editStudyTask(plan, task, 50, app.planDate(1), s), false);
  assert.equal(app.editStudyTask(plan, task, 10, app.planDate(2), s), false);
  assert.equal(app.editStudyTask(plan, task, 10, app.planDate(1), s), true);
  assert.ok(app.validStudyPlan(plan));
});

test("legacy workspace, backup round trip, missing source and malformed budgets", () => {
  const { data, a, make, paper, live } = fixture();
  assert.ok(app.isValidWorkspace(data));
  paper(a.units[0]);
  data.studyPlan = make();
  const copy = JSON.parse(JSON.stringify(data));
  assert.ok(app.isValidWorkspace(copy));
  assert.equal(JSON.stringify(copy.studyPlan), JSON.stringify(data.studyPlan));
  data.papers = [];
  const t = data.studyPlan.tasks[0];
  assert.equal(app.completeStudyTask(data, t, live(data.studyPlan).get(t.id)), false);
  assert.ok(app.isValidWorkspace(data));
  copy.studyPlan.tasks[0].minutes = 61;
  assert.equal(app.isValidWorkspace(copy), false);
  data.studyPlan.settings.minutes = -1;
  assert.equal(app.isValidWorkspace(data), false);
});

test("missed days roll forward while edited work and completed sessions survive", () => {
  const { data, a, make, live } = fixture();
  const old = make({ minutes: 45 });
  const [done, edit] = old.tasks;
  app.completeStudyTask(data, done, live(old).get(done.id));
  edit.pinned = true;
  edit.minutes = 12;
  old.start = app.planDate(-1);
  old.tasks.forEach(t => { t.date = old.start; });
  const next = make({ minutes: 30, days: 3 }, old);
  assert.equal(next.history[0].id, done.id);
  assert.equal(next.tasks[0].date, app.planDate());
  assert.equal(next.tasks[0].minutes, 12);
  assert.ok(app.validStudyPlan(next));
  a.exams.endSem.paperDate = app.planDate();
  const later = next.tasks.find(t => t.date > app.planDate());
  assert.equal(app.completeStudyTask(data, later, live(next).get(later.id)), false);
  assert.ok(make({ days: 3 }, next).tasks.every(t => !t.date || t.date <= app.planDate()));
});

test("bank changes update active status and confirmed work cannot be squeezed below its duration", () => {
  const { data, a, make, paper, prepare, live } = fixture();
  const q = paper(a.units[0]);
  const plan = make();
  prepare(q, "Prepared");
  assert.ok(app.studyFinished(plan.tasks[0], live(plan).get(q.id)));
  assert.throws(() => make({ minutes: 5 }, plan), /already completed/);
  const next = make({}, plan);
  assert.ok(next.tasks[0].done);
  assert.ok(app.isValidWorkspace({ ...data, studyPlan: next }));
});
