const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./helpers/load-scripts")();

test("schema 1 accepts a saved semester without papers or topic aliases", () => {
  const data = JSON.parse(JSON.stringify(app.makeDemoWorkspace()));
  assert.equal(data.version, 1);
  assert.equal(app.isValidWorkspace(data), true);
});

test("invalid schema, dates, duplicate IDs and non-boolean completion fail validation", () => {
  for (const change of [
    data => data.version = 99,
    data => data.exams.midSem.startDate = "2025-02-29",
    data => data.subjects[0].id = data.subjects[1].id,
    data => data.subjects[0].units[0].topics[0].complete = "true",
  ]) {
    const data = app.makeDemoWorkspace();
    change(data);
    assert.equal(app.isValidWorkspace(data), false);
  }
});

test("default scopes, empty scopes and shared completion stay distinct", () => {
  const subject = app.makeDemoWorkspace().subjects[0];
  const [mid, end] = app.exams;
  assert.equal(app.getExamUnits(subject, mid).length, 3);
  assert.equal(app.getExamUnits(subject, end).length, 5);
  assert.equal(app.getProgress(app.getExamUnits(subject, mid)).percentage, 50);
  subject.units[0].topics[1].complete = true;
  assert.equal(app.getProgress(app.getExamUnits(subject, end)).percentage, 67);
  subject.exams.midSem.includedUnitIds = [];
  assert.equal(app.getProgress(app.getExamUnits(subject, mid)).percentage, null);
});

test("unreadable storage is reported and never overwritten on load", () => {
  for (const raw of ["{", '{"version":99}']) {
    let writes = 0;
    app.localStorage = { getItem: () => raw, setItem: () => writes++, removeItem: () => writes++ };
    assert.equal(app.loadWorkspace().unreadable, true);
    assert.equal(writes, 0);
  }
});

test("loading prunes stale references while keeping the question and valid links", () => {
  const data = app.makeDemoWorkspace();
  const subject = data.subjects[0];
  const unit = subject.units[0];
  const id = unit.topics[0].id;
  subject.exams.midSem.includedUnitIds = [unit.id, "missing", unit.id];
  const question = { ...app.newQuestion(), text: "Explain arrays", topicIds: [id, "missing"],
    autoTopicIds: ["missing"], rejectedTopicIds: ["missing"] };
  data.papers = [{ id: "paper", subjectId: subject.id, examKey: "midSem", year: "2025",
    academicSession: "2025-26", questions: [question] }];
  app.localStorage = { getItem: key => key === "preptrack.workspace" ? JSON.stringify(data) : null };
  const loaded = app.loadWorkspace().data;
  assert.deepEqual([...loaded.subjects[0].exams.midSem.includedUnitIds], [unit.id]);
  const saved = loaded.papers[0].questions[0];
  assert.equal(saved.id, question.id);
  assert.deepEqual([...saved.topicIds], [id]);
  assert.equal(saved.autoTopicIds.length + saved.rejectedTopicIds.length, 0);
});
