const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./helpers/load-scripts")();

test("numbered subparts keep explicit marks, optional status and maximum marks", () => {
  const { questions, meta } = app.parsePaperQuestions(
    "Maximum Marks: 10\nQ2(a) Explain sorting [10 marks]\nQ2(b) Explain searching [optional] [5 marks]");
  assert.equal(meta.maximumMarks, 10);
  assert.deepEqual(Array.from(questions, q => [q.number, q.subpart, q.marks]), [["2", "a", 10], ["2", "b", 5]]);
  assert.equal(questions[1].requirement, "optional");
  assert.equal(app.paperMarks({ questions }).offered, 15);
});

test("MCQ options stay with the stem and do not create extra questions", () => {
  const { questions } = app.parsePaperQuestions(
    "Q1. Which of the following is a tree? [2 marks]\na) AVL tree\nb) Stack\nc) Queue\nQ2. Explain hashing.");
  assert.equal(questions.length, 2);
  assert.equal(questions[0].kind, "mcq");
  assert.equal(questions[0].options.length, 3);
  assert.equal(questions[1].marks, null);
});

test("unnumbered input remains reviewable without invented numbers or marks", () => {
  const result = app.parsePaperQuestions("Describe binary search");
  assert.ok(result.warnings.length);
  assert.equal(result.questions[0].number, "");
  assert.equal(result.questions[0].marks, null);
});

test("older question records validate and explicit zero marks count as known", () => {
  const question = { id: "q", text: "Define a stack", number: "1", subpart: "", section: "",
    sourceUnit: "", requirement: "unknown", topicIds: [], marks: 0 };
  const paper = { id: "p", subjectId: "s", year: "2026", academicSession: "2025-26",
    examKey: "endSem", questions: [question] };
  assert.equal(app.validPaper(paper), true);
  assert.equal(app.paperMarks(paper).known, 1);
  question.marks = null;
  assert.equal(app.paperMarks(paper).known, 0);
  question.marks = -1;
  assert.equal(app.validPaper(paper), false);
  question.marks = 5;
  question.autoTopicIds = [null];
  assert.equal(app.validPaper(paper), false);
});
