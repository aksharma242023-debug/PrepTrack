"use strict";

// Compare the work requested, never just the topics attached to a question.
function bankSignature(question) {
  const stem = question.text.trim().normalize("NFC").replace(/\s+/g, " ");
  const kind = question.kind === "mcq" || question.options?.length ? "mcq" : "written";
  // Preserve symbols, case and values in calculations, code and short expressions.
  const technical = /[\d=+<>*^/\\{}|%_#:$\[\]−-]|\b[A-Za-z]\b(?!['’]s)/.test(
    stem.replace(/\b(?:a|an|the)\b/gi, "").replace(/['’]s\b/g, "").replace(/shortest-path/gi, "shortest path"));
  let key = stem;
  if (!technical && kind === "written") {
    key = stem.toLowerCase().replace(/[?.!]+$/, "")
      .replace(/^(?:explain|describe)\s+(?:the\s+)?/, "explain ")
      .replace(/^what is (?:a |an |the )?/, "define ")
      .replace(/^define (?:a |an |the )?/, "define ")
      .replace(/\bdijkstra(?:['’]s)? (?:shortest[ -]path )?algorithm\b/g, "dijkstra algorithm")
      .replace(/\bboyce[ -]codd normal form\b/g, "bcnf")
      .replace(/\bnormalisation\b/g, "normalization")
      .replace(/\bwith (?:a |an )?(?:suitable )?example\b/g, "with example");
  }
  // An example, proof, comparison or extra task changes the expected answer.
  return JSON.stringify([kind, key, question.tasks || [], question.options || []]);
}

function bankKind(question) {
  if (question.kind === "mcq" || question.options?.length) return "mcq";
  return question.kind === "long" || question.marks >= 5 ? "long" : "other";
}

function bankEntry(paper, question, topicMap) {
  const ids = new Set([...question.topicIds, ...(question.autoTopicIds || [])]);
  const links = Array.from(ids, id => topicMap.get(id)).filter(Boolean);
  return { paper, question, links, kind: bankKind(question) };
}

function buildQuestionBank(data, subject, examKey) {
  const papers = (data.papers || []).filter(p => p.subjectId === subject.id && p.examKey === examKey);
  const scope = new Set(getExamUnits(subject, exams.find(exam => exam.key === examKey)).map(unit => unit.id));
  const topics = new Map(paperTopicEntries(subject).map(entry => [entry.topic.id, entry]));
  const records = preparationByQuestion(data);
  // A new variant can join a manual group only when its wording identifies
  // one group. Identical stems that the student split are deliberately ambiguous.
  const manual = new Map();
  for (const paper of papers) {
    for (const question of paper.questions) {
      const record = records.get(question.id);
      if (!record?.manual) continue;
      const signature = bankSignature(question);
      if (!manual.has(signature)) manual.set(signature, record);
      else if (manual.get(signature) !== record) manual.set(signature, null);
    }
  }
  const buckets = new Map();
  for (const paper of papers) {
    for (const question of paper.questions) {
      const record = records.get(question.id);
      // A manual group uses its record as a key, keeping a split separate on reload.
      const signature = bankSignature(question);
      const key = record?.manual ? record : manual.get(signature) || signature;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(bankEntry(paper, question, topics));
    }
  }

  const groups = [];
  for (const entries of buckets.values()) {
    const ids = entries.map(entry => entry.question.id);
    const sources = [...new Set(ids.map(id => records.get(id)).filter(Boolean))];
    const units = new Set(entries.flatMap(entry => entry.links.map(link => link.unit.id)));
    const inScope = [...units].some(id => scope.has(id));
    const written = entries.filter(entry => entry.kind === "long");
    groups.push({
      entries, ids, units, hasRecord: sources.length > 0,
      preparation: combinedPreparation(sources, ids, subject, examKey, entries[0].question.text),
      scope: inScope ? 2 : units.size ? 0 : 1,
      appearances: new Set(entries.map(entry => entry.paper.id)).size,
      marks: entries.reduce((sum, entry) => sum + (entry.question.marks ?? 0), 0),
      long: written.length > 0,
      eight: written.some(entry => entry.question.marks === 8),
    });
  }

  // Recurrence comes first. Break ties using the syllabus scope and paper format.
  groups.sort((a, b) => b.appearances - a.appearances || b.entries.length - a.entries.length ||
    b.scope - a.scope || Number(b.long) - Number(a.long) ||
    Number(b.eight) - Number(a.eight) || b.marks - a.marks ||
    a.entries[0].question.text.localeCompare(b.entries[0].question.text));
  groups.forEach((group, index) => { group.rank = index + 1; });
  return { papers, groups };
}

function bankMatches(group, filters) {
  const status = group.preparation.status;
  if (filters.status === "pending" ? status === "Prepared" : filters.status && status !== filters.status) return false;
  // All filters must be true for the same original appearance.
  return group.entries.some(({ paper, question, links, kind }) =>
    (!filters.kind || kind === filters.kind) &&
    (!filters.year || filters.year === paper.year) &&
    (!filters.marks || filters.marks === String(question.marks)) &&
    (!filters.unit || (filters.unit === "unlinked" ? !links.length : links.some(link => link.unit.id === filters.unit))));
}

function preparationTotals(groups) {
  const total = groups.length;
  const prepared = groups.filter(group => group.preparation.status === "Prepared").length;
  const revision = groups.filter(group => group.preparation.status === "Needs Revision").length;
  return { total, prepared, pending: total - prepared, revision, percent: total ? Math.round(100 * prepared / total) : 0 };
}
