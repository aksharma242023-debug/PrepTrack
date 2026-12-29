const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./helpers/load-scripts")();

function drafts() {
  const text = "Subject: Algorithms | CS201\nUnit I: Searching\nBinary Search\nUnit II: Sorting\nMerge Sort";
  return app.parseSyllabus([{ name: "Synthetic", pages: [{ number: 1, text }] }]).subjects;
}

test("subject codes, Roman unit numbers and topics survive import", () => {
  const [subject] = app.mergeSyllabus([], drafts()).subjects;
  assert.equal(subject.code, "CS201");
  assert.equal(subject.units.length, 2);
  assert.match(subject.units[1].name, /^Unit 2/);
  assert.equal(subject.units[1].topics[0].name, "Merge Sort");
});

test("reimport skips duplicates and preserves IDs, custom scope, date and completion", () => {
  const original = app.mergeSyllabus([], drafts()).subjects;
  const subject = original[0];
  const unit = subject.units[0];
  unit.topics[0].complete = true;
  subject.exams.midSem = { paperDate: "2026-03-20", includedUnitIds: [unit.id] };
  const next = drafts();
  next[0].units[0].topics.push("Linear Search");
  const result = app.mergeSyllabus(original, next);
  assert.equal(result.skippedTopics, 2);
  assert.equal(result.addedTopics, 1);
  assert.equal(unit.topics.length, 1);
  const merged = result.subjects[0];
  assert.deepEqual(merged.exams.midSem, subject.exams.midSem);
  assert.equal(merged.units[0].topics[0].id, unit.topics[0].id);
  assert.equal(merged.units[0].topics[0].complete, true);
});

test("a conflict after a valid addition leaves the source untouched", () => {
  const original = app.mergeSyllabus([], drafts()).subjects;
  const [addition] = drafts();
  addition.units[0].topics.push("Linear Search");
  assert.throws(() => app.mergeSyllabus(original, [addition, { ...addition, type: "practical" }]), /classified/);
  assert.equal(original[0].units[0].topics.length, 1);
});

test("PDF coordinates reconstruct rows in reading order despite small baseline differences", () => {
  const item = (str, x, y) => ({ str, transform: [1, 0, 0, 1, x, y], width: 10 });
  const rows = app.pdfRows([item("Sort", 30, 81), item("Unit I", 0, 100), item("Merge", 0, 80)]);
  assert.deepEqual(Array.from(rows, app.pdfRowText), ["Unit I", "Merge Sort"]);
});

function table(title, label, description) {
  const row = (...cells) => cells.map((text, index) => ({ text, x: index * 180, width: 80 }));
  const rows = [row("Course Name: " + title), row("Unit", "Description", "Hours"),
    row(label, description, "3")];
  return app.parseSyllabusTable({ name: "Synthetic", pages: [{ number: 1, rows }] }).subject;
}

test("theory tables separate hours and keep parenthesised lists together", () => {
  const draft = table("Algorithms", "Unit I: Basics", "Search (linear, binary), Sorting");
  assert.equal(draft.teachingHours, 3);
  assert.deepEqual([...draft.units[0].topics], ["Search (linear, binary)", "Sorting"]);
});

test("practical tables keep an experiment description in a single record", () => {
  const description = "Implement push, pop and peek";
  const draft = table("Algorithms Lab", "Experiment 1", description);
  assert.equal(draft.type, "practical");
  assert.deepEqual([...draft.units[0].topics], [description]);
});
