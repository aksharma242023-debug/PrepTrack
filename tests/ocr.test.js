const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./helpers/load-scripts")();

test("image and PDF validation uses signatures, including WebP, not a misleading extension", async () => {
  for (const [signature, kind] of [["%PDF-1.7", "pdf"], ["\xff\xd8\xff\xe0", "image"],
    ["\x89PNG\r\n\x1a\n", "image"], ["RIFF1234WEBP", "image"]]) {
    assert.equal(await app.documentKind(new Blob([Buffer.from(signature, "latin1")])), kind);
  }
  await assert.rejects(app.documentKind(new File(["not a photo"], "paper.jpeg")), /Choose a PDF/);
  await assert.rejects(app.documentKind(new Blob()), /Choose a PDF/);
});

test("only a scan, blank page or image with a short running header needs OCR", () => {
  assert.ok(app.needsRecognition("", false));
  assert.ok(app.needsRecognition("Page 3 of 4", true));
  assert.ok(app.needsRecognition("University Examination", true));
  assert.equal(app.needsRecognition("Q4. Define hash table.", true), false);
  assert.equal(app.needsRecognition("continued answer", false), false);
});

test("quarter turns and spread splitting preserve the selected rectangle and invalidate stale OCR", () => {
  const page = app.imagePage({});
  page.crop = [0.25, 0, 0.5, 1];
  page.text = "Old reading";
  page.done = true;
  app.turnPage(page, 1);
  app.turnPage(page, -1);
  assert.deepEqual([...page.crop], [0.25, 0, 0.5, 1]);
  assert.equal(page.done, false);
  const [left, right] = app.splitSpread(page);
  assert.deepEqual([...left.crop], [0.25, 0, 0.25, 1]);
  assert.deepEqual([...right.crop], [0.5, 0, 0.25, 1]);
  assert.equal(right.text, "");
  assert.equal(right.file, left.file);
});

test("OCR reconstruction excludes administrative lines and keeps code and punctuation intact", () => {
  const result = app.cleanRecognition("Roll No: ___\nTime: 3 hours\nGeneral Instructions:\n1. Attempt any two questions\nQl. Trace x++; if (x <= 9) { y = x * 2; }\n[BL: 2]\nPage 1 of 2");
  assert.equal(result.text, "Q1. Trace x++; if (x <= 9) { y = x * 2; }");
  assert.ok(result.warnings.length);
  assert.equal(app.cleanRecognition("1. Choose the correct option").text, "1. Choose the correct option");
});

test("joining pages keeps wrapped text and repeated university headers out of questions", () => {
  const result = app.reconstructPages([{ text: "University Examination\nQ1. Explain binary\nPage 1" },
    { text: "University Examination\nsearch in detail. [8 marks]\nQ2. Define a stack." }]);
  const { questions } = app.parsePaperQuestions(result.text);
  assert.equal(questions.length, 2);
  assert.equal(questions[0].text, "Explain binary search in detail.");
  assert.equal(questions[0].marks, 8);
  assert.equal(questions[1].marks, null);
});

test("consecutive misread Roman labels are flagged across pages and options stay with MCQs", () => {
  const result = app.reconstructPages([
    { text: "May 2026 2025-26\nMaximum Marks: 10\nUnit II\nQl.\n(i) Which is correct? [2 marks]\na) FIFO\nb) LIFO" },
    { text: "(if) Which is correct about trees? [2 marks]\na) Root\nb) Leaf\n(iif) Explain traversal. [8 marks]" },
  ]);
  const { questions, meta } = app.parsePaperQuestions(result.text);
  assert.equal(meta.maximumMarks, 10);
  assert.equal(meta.year, "2026");
  assert.deepEqual(Array.from(questions, q => [q.number, q.subpart, q.kind, q.marks]),
    [["1", "i", "mcq", 2], ["1", "ii", "mcq", 2], ["1", "iii", "long", 8]]);
  assert.equal(questions[1].options.length, 2);
  assert.equal(questions[2].sourceUnit, "Unit II");
  assert.equal(result.warnings.length, 3);
  assert.equal(app.reconstructPages([{ text: "(if) x += 1;" }]).text, "(if) x += 1;");
});

test("unclear marks and missing question numbers produce warnings without invented values", () => {
  const result = app.reconstructPages([{ text: "Q1. Describe heaps [B marks]\nQ3. Describe queues [0 marks]" }]);
  assert.ok(result.warnings.some(message => message.includes("missing")));
  assert.ok(result.warnings.some(message => message.includes("B marks")));
  const { questions } = app.parsePaperQuestions(result.text);
  assert.deepEqual(Array.from(questions, q => [q.number, q.marks]), [["1", null], ["3", 0]]);
});

test("duplicate comparisons recognise identical scans and warn on small OCR differences", () => {
  const paper = text => ({ questions: [{ text }] });
  const pdf = paper("Explain binary search and compare with linear search.");
  const photo = paper("Explain  BINARY search and compare with linear search");
  assert.equal(app.comparablePaper(pdf), app.comparablePaper(photo));
  assert.ok(app.similarPaper(pdf, paper(photo.questions[0].text + " extra")));
  assert.equal(app.similarPaper(pdf, paper("Define a normal form.")), false);
});

test("sequential recovery retries only the failed page, skipping selectable PDF text", async () => {
  const pages = [{ done: true, text: "PDF" }, {}, {}];
  const signal = new AbortController().signal;
  const calls = [];
  await app.recognizePages(pages, async page => {
    if (page === pages[1]) throw Error("Damaged page");
    return { text: "Readable" };
  }, signal, index => calls.push(index));
  assert.equal(pages[1].error, "Damaged page");
  await app.recognizePages(pages, async () => ({ text: "Recovered" }), signal, index => calls.push(index));
  assert.deepEqual(calls, [1, 2, 1]);
  assert.deepEqual(pages.map(p => p.text), ["PDF", "Recovered", "Readable"]);
});

test("cancellation drops late output and does not start the next page", async () => {
  const controller = new AbortController();
  const pages = [{}, {}, {}];
  const calls = [];
  await assert.rejects(app.recognizePages(pages, async page => {
    if (page === pages[1]) controller.abort();
    return { text: "Sample" };
  }, controller.signal, i => calls.push(i)), { name: "AbortError" });
  assert.deepEqual(calls, [0, 1]);
  assert.equal(pages[0].text, "Sample");
  assert.equal(pages[1].text, undefined);
});

test("OCR page data stays outside the schema 1 backup, existing student settings survive", () => {
  const data = app.makeDemoWorkspace();
  const before = JSON.stringify(data.subjects);
  const source = { text: "Q1. Explain arrays [8 marks]", file: "private.jpg", thumb: "temporaryImage" };
  const parsed = app.parsePaperQuestions(app.reconstructPages([source]).text);
  assert.equal(data.papers, undefined);
  const paper = { id: app.makeId(), subjectId: data.subjects[0].id, year: "2026", academicSession: "Sample",
    examKey: "endSem", questions: parsed.questions };
  app.reanalysePaper(paper, data.subjects[0]);
  data.papers = [paper];
  const backup = JSON.stringify(data);
  assert.doesNotMatch(backup, /temporaryImage|private\.jpg/);
  assert.equal(JSON.stringify(data.subjects), before);
  assert.ok(app.isValidWorkspace(JSON.parse(backup)));
  assert.equal(app.buildQuestionBank(data, data.subjects[0], "endSem").groups.length, 1);
});

test("cancelling or failing a retry leaves the earlier reading available", async () => {
  const page = { done: true, text: "Reviewed text" };
  const stop = new AbortController();
  await assert.rejects(app.recognizePages([page], async () => {
    stop.abort();
    return { text: "Late replacement" };
  }, stop.signal, () => {}, true), { name: "AbortError" });
  assert.equal(page.text, "Reviewed text");
  await app.recognizePages([page], async () => ({ text: "" }), new AbortController().signal, () => {}, true);
  assert.equal(page.text, "Reviewed text");
  assert.equal(page.done, true);
  assert.ok(page.error);
});

test("an emptied selectable page in a mixed PDF is never sent to the image reader", async () => {
  const pages = [{ selectable: true, text: "", done: false }, { done: false }];
  const calls = [];
  await app.recognizePages(pages, async page => {
    calls.push(page);
    return { text: "Image text" };
  }, new AbortController().signal, () => {});
  assert.equal(calls.length, 1);
  assert.match(pages[0].error, /PDF text/);
  assert.equal(pages[1].text, "Image text");
});

test("a printed section before the first numbered question survives the exam header", () => {
  const raw = "End Semester Examination May 2026\nMaximum Marks: 100\nSection B\nUnit II\nQ1. Explain sorting [8 marks]";
  const [q] = app.parsePaperQuestions(app.cleanRecognition(raw).text).questions;
  assert.equal(q.section, "Section B");
  assert.equal(q.sourceUnit, "Unit II");
});
