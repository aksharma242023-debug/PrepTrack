const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./helpers/load-scripts")();

test("priority thresholds use distinct paper counts", () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(app.paperPriority),
    ["Not yet observed", "Low", "Medium", "High", "High"]);
});

test("rank by papers, then question count, known marks and finally topic name", () => {
  function topic(name, appearances, marks) {
    return { topic: { name }, appearances, entries: marks.map(value => ({ question: { marks: value } })) };
  }
  const results = [topic("Z", 2, [1, null]), topic("C", 1, [10]), topic("B", 1, [10]),
    topic("Y", 1, [1, 1, 1]), topic("A", 1, [5]), topic("Missing", 0, [])];
  assert.deepEqual(Array.from(app.rankObservedTopics(results), row => row.topic.name), ["Z", "Y", "B", "C", "A"]);
});

test("frequency, manual precedence and per-unit totals respect exam and subject boundaries", () => {
  const subject = app.makeSubject("Algorithms", "", "theory");
  const [a, b, c] = ["Search", "Sort", "Graphs"].map(app.makeTopic);
  subject.units[0].topics = [a, b];
  subject.units[1].topics = [c];
  const q = { ...app.newQuestion(), text: "Example", topicIds: [a.id], autoTopicIds: [b.id, c.id], marks: 5 };
  const auto = { ...app.newQuestion(), text: "Example", autoTopicIds: [a.id], marks: null };
  const paper = { id: "one", subjectId: subject.id, examKey: "midSem", questions: [q, auto] };
  const papers = [paper, { ...paper, id: "two", questions: [{ ...auto, id: app.makeId() }] },
    { ...paper, id: "three", questions: [{ ...app.newQuestion(), text: "Other" }] },
    { ...paper, id: "four", examKey: "endSem" }, { ...paper, id: "five", subjectId: "other" }];
  const stats = app.analyzePapers(papers, subject, "midSem");
  assert.equal(stats.paperCount, 3);
  assert.equal(stats.matchCounts.manual, 1);
  assert.equal(stats.matchCounts.automatic, 2);
  assert.equal(stats.matchCounts.unmatched, 1);
  assert.equal(stats.topics.get(a.id).entries.length, 3);
  assert.equal(stats.topics.get(a.id).appearances, 2);
  assert.equal(stats.topics.get(a.id).percentage, 67);
  assert.equal(stats.units.get(subject.units[0].id).count, 3);
  assert.equal(stats.units.get(subject.units[0].id).marks, 5);
  assert.equal(stats.units.get(subject.units[1].id).marks, 5);
});
