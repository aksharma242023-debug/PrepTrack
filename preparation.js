"use strict";

const preparationStatuses = ["Not Started", "In Progress", "Prepared", "Needs Revision"];

function validPreparation(records) {
  if (!Array.isArray(records)) return false;
  const seen = new Set();
  for (const record of records) {
    if (!isObject(record) || !Array.isArray(record.questionIds) || !record.questionIds.length ||
        !record.questionIds.every(hasText) || !preparationStatuses.includes(record.status) ||
        typeof record.manual !== "boolean" || !hasText(record.subjectName) || !hasText(record.title) ||
        !exams.some(exam => exam.key === record.examKey) ||
        typeof record.notes !== "string" || typeof record.outline !== "string" ||
        !(record.minutes === null || (Number.isSafeInteger(record.minutes) && record.minutes > 0))) return false;
    for (const id of record.questionIds) {
      if (seen.has(id)) return false;
      seen.add(id);
    }
  }
  return true;
}

function preparationByQuestion(data) {
  const records = new Map();
  for (const record of data.preparation || []) {
    for (const id of record.questionIds) records.set(id, record);
  }
  return records;
}

function combinedPreparation(records, questionIds, subject, examKey, title) {
  const distinct = key => [...new Set(records.map(record => record[key]).filter(Boolean))];
  const statuses = distinct("status");
  const estimates = distinct("minutes");
  return {
    questionIds, subjectName: subject.name, examKey, title,
    manual: records.some(record => record.manual),
    status: statuses.length > 1 ? "In Progress" : statuses[0] || "Not Started",
    notes: distinct("notes").join("\n\n"),
    outline: distinct("outline").join("\n\n"),
    minutes: estimates.length ? Math.max(...estimates) : null,
  };
}

// Replace only the affected records. A split gives both sides a copy of the notes.
function storePreparation(data, record) {
  const ids = new Set(record.questionIds);
  const kept = [];
  for (const old of data.preparation || []) {
    const remaining = old.questionIds.filter(id => !ids.has(id));
    if (remaining.length) kept.push({ ...old, questionIds: remaining });
  }
  data.preparation = [...kept, record];
}

function mergePreparation(data, first, second, subject, examKey) {
  const combined = combinedPreparation([first.preparation, second.preparation],
    [...first.ids, ...second.ids], subject, examKey, first.preparation.title);
  storePreparation(data, { ...combined, manual: true });
}

function splitPreparation(data, group, id) {
  if (group.ids.length < 2 || !group.ids.includes(id)) return;
  const record = { ...group.preparation, manual: true };
  storePreparation(data, { ...record, questionIds: group.ids.filter(item => item !== id) });
  storePreparation(data, { ...record, questionIds: [id] });
}

function archivedPreparation(data) {
  const active = new Set((data.papers || []).flatMap(p => p.questions.map(q => q.id)));
  return (data.preparation || []).filter(record => !record.questionIds.some(id => active.has(id)));
}

// After a paper edit, carry progress onto new variants before an older source
// can be deleted. An entirely missing group stays available in the archive.
function syncPreparation(data) {
  if (!data.preparation?.length) return;
  const next = archivedPreparation(data);
  for (const subject of data.subjects) {
    for (const exam of exams) {
      const bank = buildQuestionBank(data, subject, exam.key);
      for (const group of bank.groups) {
        if (group.hasRecord) next.push(group.preparation);
      }
    }
  }
  data.preparation = next;
}
