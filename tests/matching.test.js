const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./helpers/load-scripts")();
const subject = app.makeSubject("Databases", "", "theory");
const normal = app.makeTopic("Boyce-Codd Normal Form");
const dependency = app.makeTopic("Functional Dependencies");
dependency.aliases = ["Attribute implication"];
subject.units[0].topics = [normal, dependency, app.makeTopic("SQL Commands")];

function automatic(input) {
  return Array.from(app.autoPaperMatches(app.suggestPaperTopics(input, subject)), hit => hit.topic.id);
}

test("specific acronyms, aliases and singular forms can match automatically", () => {
  assert.deepEqual(automatic("Explain BCNF"), [normal.id]);
  assert.deepEqual(automatic("Describe attribute implication"), [dependency.id]);
  assert.deepEqual(automatic("Define a functional dependency"), [dependency.id]);
});

test("generic terms and MCQ distractors cannot establish links", () => {
  assert.deepEqual(automatic({ text: "Which database uses SQL?", options: ["BCNF"] }), []);
  assert.deepEqual(automatic({ text: "Discuss", tasks: ["Explain BCNF"] }), [normal.id]);
});

test("reanalysis keeps manual and rejected decisions while clearing obsolete automatic links", () => {
  const q = { ...app.newQuestion(), text: "Explain BCNF and functional dependencies",
    topicIds: [dependency.id], rejectedTopicIds: [normal.id], autoTopicIds: ["obsolete"] };
  assert.ok(automatic(q).includes(normal.id));
  app.reanalysePaper({ questions: [q] }, subject);
  assert.deepEqual(q.topicIds, [dependency.id]);
  assert.deepEqual(q.rejectedTopicIds, [normal.id]);
  assert.equal(q.autoTopicIds.length, 0);
  assert.equal(app.paperMatchState(q, subject).status, "manual");
});
