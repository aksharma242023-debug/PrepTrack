const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./helpers/load-scripts")();

function fixture() {
  const data = app.makeDemoWorkspace();
  const subject = data.subjects[0];
  data.papers = [];
  const topic = subject.units[0].topics[0];
  function question(text, marks = 8, extra = {}) {
    return { ...app.newQuestion(), text, marks, kind: "long", topicIds: [topic.id], ...extra };
  }
  function paper(year, ...questions) {
    const paper = { id: app.makeId(), subjectId: subject.id, examKey: "endSem",
      year: String(year), academicSession: "Sample", questions };
    data.papers.push(paper);
    return paper;
  }
  const groups = () => app.buildQuestionBank(data, subject, "endSem").groups;
  return { data, subject, question, paper, groups };
}

test("equivalent stems share one group with all wording and sources intact", () => {
  const { question, paper, groups } = fixture();
  paper(2024, question("Explain Dijkstra's algorithm."));
  paper(2025, question("Describe Dijkstra’s shortest path algorithm."));
  paper(2026, question("Explain Dijkstra’s algorithm with an example."));
  const bank = groups();
  assert.equal(bank.length, 2);
  assert.equal(bank[0].appearances, 2);
  assert.equal(bank[0].entries[1].paper.year, "2025");
  assert.equal(bank[0].entries[1].question.text, "Describe Dijkstra’s shortest path algorithm.");
});

test("a shared topic never erases differences in intent, numbers, tasks or MCQ options", () => {
  const { question, paper, groups } = fixture();
  paper(2024, question("Define BCNF"), question("Explain BCNF"), question("Explain BCNF", 8, { tasks: ["Prove it"] }),
    question("Calculate x + 2"), question("Calculate x - 2"), question("Calculate x + 3"),
    question("Choose one", 1, { kind: "mcq", options: ["A", "B"] }),
    question("Choose one", 1, { kind: "mcq", options: ["B", "A"] }));
  assert.equal(groups().length, 8);
});

test("separate papers in the same year count separately, repeated questions within one count once", () => {
  const { question, paper, groups } = fixture();
  paper(2025, question("Define queue"), question("What is a queue?"));
  paper(2025, question("Define a queue"));
  const [group] = groups();
  assert.equal(group.appearances, 2);
  assert.equal(group.entries.length, 3);
  assert.equal(group.marks, 24);
});

test("ranking uses paper recurrence, frequency, long answers and known marks within scope", () => {
  const { question, paper, groups } = fixture();
  paper(2024, question("Repeat", 2), question("Twice", 2), question("Twice", 2),
    question("Eight", 8), question("Five", 5), question("Unknown", null), question("Quiz", 1, { kind: "mcq" }));
  paper(2025, question("Repeat", 2));
  assert.deepEqual(Array.from(groups(), g => g.preparation.title), ["Repeat", "Twice", "Eight", "Five", "Unknown", "Quiz"]);
});

test("scope and saved topic links decide unit placement, never question numbers", () => {
  const { question, paper, groups, subject } = fixture();
  subject.exams.endSem.includedUnitIds = [subject.units[3].id];
  paper(2024, question("Outside"), question("Inside", 5, { topicIds: [], autoTopicIds: [subject.units[3].topics[0].id] }),
    question("Unassigned", 8, { topicIds: [], number: "4" }));
  assert.deepEqual(Array.from(groups(), g => g.scope), [2, 1, 0]);
  assert.equal(app.bankMatches(groups()[0], { unit: subject.units[3].id }), true);
  assert.equal(app.bankMatches(groups()[1], { unit: "unlinked" }), true);
});

test("filters use a single matching appearance and respect zero and unknown marks", () => {
  const { question, paper, groups } = fixture();
  paper(2024, question("Queue", 0));
  paper(2025, question("Queue", null));
  const [group] = groups();
  assert.equal(app.bankMatches(group, { year: "2025", marks: "0" }), false);
  assert.equal(app.bankMatches(group, { year: "2024", marks: "0" }), true);
  assert.equal(app.bankMatches(group, { marks: "null", status: "pending", kind: "long" }), true);
  assert.equal(app.bankMatches(group, { kind: "mcq" }), false);
});

test("exams and subjects never share banks or completion", () => {
  const { data, question, paper, groups } = fixture();
  paper(2024, question("Hashing")).examKey = "midSem";
  paper(2024, question("Hashing")).subjectId = data.subjects[1].id;
  paper(2024, question("Hashing"));
  assert.equal(groups()[0].appearances, 1);
});

test("manual merge and split preserve distinct notes, then survive a JSON round trip", () => {
  const { data, subject, question, paper, groups } = fixture();
  paper(2025, question("Explain a queue"), question("Explain a priority queue"));
  const [first, second] = groups();
  app.storePreparation(data, { ...first.preparation, status: "Prepared", notes: "FIFO", minutes: 5 });
  app.storePreparation(data, { ...second.preparation, notes: "Heap", minutes: 15 });
  app.mergePreparation(data, ...groups(), subject, "endSem");
  const [merged] = groups();
  assert.equal(groups().length, 1);
  assert.equal(merged.preparation.status, "In Progress");
  assert.equal(merged.preparation.minutes, 15);
  assert.equal(merged.preparation.notes, "FIFO\n\nHeap");
  app.splitPreparation(data, merged, merged.ids[0]);
  const backup = JSON.parse(JSON.stringify(data));
  assert.equal(app.isValidWorkspace(backup), true);
  const restored = app.buildQuestionBank(backup, backup.subjects[0], "endSem").groups;
  assert.equal(restored.length, 2);
  assert.ok(restored.every(group => group.preparation.notes === "FIFO\n\nHeap"));
});

test("splitting identical stems overrides automatic grouping on refresh", () => {
  const { data, question, paper, groups } = fixture();
  paper(2024, question("Explain arrays"));
  paper(2025, question("Describe arrays"));
  const [group] = groups();
  app.splitPreparation(data, group, group.ids[0]);
  app.syncPreparation(data);
  assert.equal(groups().length, 2);
});

test("all four statuses survive validated backup loading without changing syllabus or analysis inputs", () => {
  const { data, question, paper, groups } = fixture();
  paper(2024, question("Explain arrays"));
  const before = JSON.stringify([data.subjects, data.papers]);
  for (const status of ["Not Started", "In Progress", "Prepared", "Needs Revision"]) {
    app.storePreparation(data, { ...groups()[0].preparation, status, notes: "Practice", outline: "Steps", minutes: 20 });
    const backup = JSON.stringify(data);
    app.localStorage = { getItem: () => backup };
    const loaded = app.loadWorkspace().data;
    const restored = app.buildQuestionBank(loaded, loaded.subjects[0], "endSem").groups;
    assert.equal(restored[0].preparation.status, status);
    assert.equal(restored[0].preparation.outline, "Steps");
    const totals = app.preparationTotals(restored);
    assert.equal(totals.percent, status === "Prepared" ? 100 : 0);
    assert.equal(totals.revision, status === "Needs Revision" ? 1 : 0);
    assert.equal(JSON.stringify([loaded.subjects, loaded.papers]), before);
  }
});

test("an added variant inherits progress after ranking changes and original paper deletion", () => {
  const { data, question, paper, groups } = fixture();
  paper(2024, question("Explain queues"));
  app.storePreparation(data, { ...groups()[0].preparation, status: "Prepared", notes: "FIFO" });
  paper(2025, question("Describe queues"), question("Stacks"));
  paper(2026, question("Stacks"));
  app.syncPreparation(data);
  data.papers.shift();
  app.syncPreparation(data);
  const queue = groups()[1];
  assert.equal(queue.rank, 2);
  assert.equal(queue.preparation.status, "Prepared");
  assert.equal(queue.preparation.notes, "FIFO");
});

test("editing a question retains notes by ID, replacing it archives them without guessing", () => {
  const { data, question, paper, groups } = fixture();
  const original = paper(2024, question("Original"));
  app.storePreparation(data, { ...groups()[0].preparation, notes: "First", outline: "Second" });
  original.questions[0].text = "Correction";
  app.syncPreparation(data);
  assert.equal(groups()[0].preparation.notes, "First");
  original.questions = [question("Correction")];
  app.syncPreparation(data);
  assert.equal(groups()[0].preparation.notes, "");
  assert.equal(app.archivedPreparation(data)[0].outline, "Second");
  assert.equal(app.isValidWorkspace(data), true);
});

test("last paper deletion preserves archived notes outside progress totals", () => {
  const { data, question, paper, groups } = fixture();
  paper(2024, question("Explain queues"));
  app.storePreparation(data, { ...groups()[0].preparation, notes: "Keep" });
  data.papers = [];
  assert.equal(app.archivedPreparation(data)[0].notes, "Keep");
  assert.equal(app.preparationTotals(groups()).total, 0);
});

test("old backups remain valid and malformed preparation is rejected", () => {
  const { data, question, paper, groups } = fixture();
  assert.equal(app.isValidWorkspace(data), true);
  paper(2024, question("Question"));
  const record = groups()[0].preparation;
  for (const invalid of [null, {}, [record, record], [{ ...record, minutes: -2 }],
    [{ ...record, notes: [] }], [{ ...record, status: "Revised" }], [{ ...record, questionIds: [] }]]) {
    assert.equal(app.isValidWorkspace({ ...data, preparation: invalid }), false);
  }
});

test("paper recurrence wins over format, with eight-mark long answers preferred for ties", () => {
  const { paper, question, groups } = fixture();
  paper(2024, question("Quiz", 2, { kind: "mcq" }), question("Essay", 10), question("Practice", 8));
  paper(2025, question("Quiz", 2, { kind: "mcq" }));
  assert.deepEqual(Array.from(groups(), g => g.preparation.title), ["Quiz", "Practice", "Essay"]);
});

test("an unambiguous new variant joins its manual group without undoing an earlier split", () => {
  const { data, subject, question, paper, groups } = fixture();
  paper(2024, question("Explain queues"), question("Discuss queues"));
  app.mergePreparation(data, ...groups(), subject, "endSem");
  paper(2025, question("Describe queues"));
  app.syncPreparation(data);
  assert.equal(groups().length, 1);
  const [group] = groups();
  app.splitPreparation(data, group, group.ids[0]);
  paper(2026, question("Explain queues"));
  app.syncPreparation(data);
  assert.equal(groups().length, 3);
  assert.ok(app.isValidWorkspace(data));
});
