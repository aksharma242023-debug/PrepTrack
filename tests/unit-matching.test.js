const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./helpers/load-scripts")();

function syllabus(...units) {
  const subject = app.makeSubject("Practice", "", "theory");
  units.forEach((names, i) => { subject.units[i].topics = names.map(app.makeTopic); });
  return subject;
}

function linked(subject, input) {
  const candidates = app.suggestPaperTopics(input, subject);
  return Array.from(app.autoPaperMatches(candidates), item => item.topic.name).sort();
}

function hint(subject, text, sourceUnit = "", number = "1") {
  const question = { ...app.newQuestion(), text, sourceUnit, number };
  const { suggestions } = app.paperMatchState(question, subject);
  return app.suggestedPaperUnit(question, subject, suggestions);
}

test("generic words and generic aliases are not matching evidence", () => {
  const s = syllabus(["Explain", "Data", "System", "Process", "Operating System"]);
  s.units[0].topics[4].aliases = ["data", "process"];
  assert.equal(app.suggestPaperTopics("Explain the data, processes and systems", s).length, 0);
});

test("a single fragment and a partial phrase remain review clues", () => {
  const s = syllabus(["Operating System", "Process Scheduling", "Binary Search Tree"]);
  for (const text of ["What is operating cost?", "Describe scheduling", "Explain binary search"]) {
    assert.deepEqual(linked(s, text), []);
    assert.equal(app.paperMatchState({ ...app.newQuestion(), text }, s).status, "uncertain");
  }
});

test("recognises grouped concepts, terminology variations and possessives", () => {
  const control = "Transaction Processing and Concurrency Control";
  const graphs = "Graphs and Shortest Path Algorithms";
  const s = syllabus([control], [graphs, "Normalization"]);
  assert.deepEqual(linked(s, "Describe a validation-based protocol"), [control]);
  assert.deepEqual(linked(s, "Apply Dijkstra’s algorithm"), [graphs]);
  assert.deepEqual(linked(s, "Explain shortest-path algorithms"), [graphs]);
  assert.deepEqual(linked(s, "Define normalisation"), ["Normalization"]);
});

test("explicit aliases can link independent topics without counting shared evidence twice", () => {
  const s = syllabus(["Binary Search", "Binary Search Tree"], ["Functional Dependencies"]);
  s.units[1].topics[0].aliases = ["Attribute implication"];
  assert.deepEqual(linked(s, "Compare a binary search tree and attribute implication"),
    ["Binary Search Tree", "Functional Dependencies"]);
});

test("capitalised initials work, while ordinary lowercase words are not inferred acronyms", () => {
  const s = syllabus(["Computer Aided Design"]);
  assert.deepEqual(linked(s, "Explain CAD"), ["Computer Aided Design"]);
  assert.deepEqual(linked(s, "cad"), []);
});

test("conflicting aliases remain uncertain even after rejecting one of them", () => {
  const s = syllabus(["Graph Traversal"], ["Tree Traversal"]);
  for (const unit of s.units.slice(0, 2)) unit.topics[0].aliases = ["Explore nodes"];
  const q = { ...app.newQuestion(), text: "Explore nodes", sourceUnit: "Unit II" };
  assert.deepEqual(linked(s, q), []);
  q.rejectedTopicIds = [s.units[0].topics[0].id];
  app.reanalysePaper({ questions: [q] }, s);
  assert.equal(q.autoTopicIds.length, 0);
  assert.equal(app.paperMatchState(q, s).status, "uncertain");
});

test("inline, parsed and stale MCQ choices cannot establish links", () => {
  const s = syllabus(["Boyce-Codd Normal Form", "Binary Search"]);
  assert.deepEqual(linked(s, "Which is correct? (a) BCNF (b) Binary Search"), []);
  const parsed = app.parsePaperQuestions("Q1. Which is correct?\na) BCNF\nb) Binary Search");
  assert.equal(parsed.questions.length, 1);
  assert.equal(parsed.questions[0].options.length, 2);
  assert.deepEqual(linked(s, parsed.questions[0]), []);
  assert.deepEqual(linked(s, { text: "Explain BCNF", kind: "mcq", tasks: ["Binary Search"] }),
    ["Boyce-Codd Normal Form"]);
});

test("a long-answer task supplies independent evidence without joining unrelated phrases", () => {
  const s = syllabus(["Binary Search", "Merge Sort"]);
  assert.deepEqual(linked(s, { text: "Compare binary", tasks: ["Search operations", "Explain merge sort"] }), ["Merge Sort"]);
});

test("question numbers never select units, even when they fit the syllabus", () => {
  const s = syllabus(["CPU Scheduling"], ["Merge Sort"]);
  assert.equal(hint(s, "Explain", "", "2"), null);
  assert.equal(hint(s, "Explain merge", "", "1"), s.units[1]);
  assert.equal(hint(s, "Explain merge", "Unit I"), s.units[1]);
});

test("printed unit breaks a tied suggestion without deciding the topic", () => {
  const s = syllabus(["Merge Sort"], ["Merge Sort"]);
  const { questions } = app.parsePaperQuestions("Maximum Marks: 5\nUnit II\nQ1. Explain Merge Sort [5 marks]");
  const [q] = questions;
  assert.equal(q.sourceUnit, "Unit II");
  assert.equal(hint(s, q.text), null);
  assert.equal(hint(s, q.text, q.sourceUnit), s.units[1]);
  assert.deepEqual(linked(s, q), []);
});

test("reanalysis counts strong links immediately and excludes uncertain candidates", () => {
  const s = syllabus(["Merge Sort"], ["Concurrency Control"]);
  const paper = { id: "p", subjectId: s.id, examKey: "endSem",
    questions: ["Explain merge", "Describe validation based protocols"].map(text => ({ ...app.newQuestion(), text })) };
  app.reanalysePaper(paper, s);
  const first = JSON.stringify(paper);
  app.reanalysePaper(paper, s);
  assert.equal(JSON.stringify(paper), first);
  const stats = app.analyzePapers([paper], s, "endSem");
  assert.equal(stats.matchCounts.automatic, 1);
  assert.equal(stats.matchCounts.uncertain, 1);
  assert.equal(stats.units.get(s.units[0].id).count, 0);
  assert.equal(stats.units.get(s.units[1].id).count, 1);
});

test("technical concepts match plural headings and grouped property lists", () => {
  const paths = "Graphs and Shortest Paths";
  const properties = "Atomicity, Consistency, Isolation and Durability";
  const s = syllabus([paths], [properties]);
  assert.deepEqual(linked(s, "Apply Dijkstra's algorithm"), [paths]);
  assert.deepEqual(linked(s, "Describe ACID properties"), [properties]);
});
