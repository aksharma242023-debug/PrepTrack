"use strict";

function newQuestion() {
  return {
    id: makeId(), number: "", subpart: "", text: "", marks: null,
    section: "", sourceUnit: "", requirement: "unknown", topicIds: [],
    kind: "unknown", options: [], tasks: [], bloom: "",
  };
}

function normalizePaperText(text) {
  return text.normalize("NFKC").toLowerCase()
    .replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function paperTopicEntries(subject) {
  return subject.units.flatMap((unit) => unit.topics.map((topic) => ({ topic, unit })));
}

const matchingStopWords = new Set("about after and are both can candidate compare command concept core data database dbms define describe discuss effect each explain find for foreign from have how into introduction its key level main management method more name one operation primary process query relation relational role secondary show some sql super system table technique technology that the their them they this through transaction two type use using used view what when where which who why will with work write".split(" "));
const specificPhrases = new Set(["primary key", "candidate key", "foreign key", "super key", "composite key"]);
const topicConcepts = [
  { topics: ["big data", "hadoop", "apache spark"], terms: ["hadoop", "spark", "hdfs", "mapreduce", "yarn"] },
  { topics: ["boyce codd normal form", "bcnf"], terms: ["bcnf", "boyce codd normal form"] },
  { topics: ["entity relationship model", "er model"], terms: ["weak entity", "identifying relationship", "er diagram"] },
  { topics: ["mapping constraints", "mapping cardinality"], terms: ["mapping cardinality", "many to many", "one to many", "many to one"] },
  { topics: ["types of sql commands", "data manipulation language", "dml"], terms: ["insert update and delete", "data manipulation language"] },
  { topics: ["testing of serializability", "serializable schedules", "serializability of schedules"], terms: ["conflict serializability", "view serializability"] },
  { topics: ["recovery from transaction failures", "transaction recovery"], terms: ["transaction recovery", "recovery in a transaction system"] },
  { exact: "tables", terms: ["create table"] },
  { exact: "views", terms: ["create view", "database view"] },
];

function paperWord(word) {
  if (word === "dependencies" || word === "dependency") return "dependency";
  if (word === "entities" || word === "entity") return "entity";
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (/(ches|shes|xes|sses|zzes)$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !/(ss|us|is|ms)$/.test(word)) return word.slice(0, -1);
  return word;
}

function paperWords(text) {
  return normalizePaperText(text).split(" ").filter(Boolean).map(paperWord);
}

function suggestPaperTopics(input, subject) {
  // Match the stem and long-answer tasks. MCQ options are distractors, not evidence.
  const text = typeof input === "string" ? input : [input.text, ...(input.tasks || [])].join(" ");
  const words = paperWords(text);
  const question = ` ${words.join(" ")} `;
  const hasPhrase = (term) => {
    const key = paperWords(term).join(" ");
    return key && question.includes(` ${key} `);
  };
  const matches = [];
  for (const { topic, unit } of paperTopicEntries(subject)) {
    const hits = new Map();
    const distinctive = (term) => paperWords(term).filter((word) => word.length >= 2 && !matchingStopWords.has(word));
    function add(term, strength) {
      const normalized = paperWords(term).join(" ");
      const words = specificPhrases.has(normalized) ? paperWords(term) : distinctive(term);
      if (!words.length || !hasPhrase(term)) return;
      const key = words.join(" ");
      if ((hits.get(key)?.score || 0) < strength) hits.set(key, { term, words, score: strength });
    }
    add(topic.name, 5);
    for (const alias of topic.aliases || []) add(alias, 5);
    const name = normalizePaperText(topic.name);
    const initials = name.split(" ").filter((word) => !["of", "the", "and"].includes(word)).map((word) => word[0]).join("");
    if (initials.length >= 3 && initials.length <= 7) add(initials.toUpperCase(), 4);
    for (const concept of topicConcepts) {
      if (concept.exact === name || concept.topics?.some((term) => ` ${name} `.includes(` ${term} `))) {
        for (const term of concept.terms) add(term, 4);
      }
    }
    const nameWords = distinctive(topic.name).filter((word) => word.length > 2);
    const group = topic.name.split(/[(),;/]|\.(?=\s)|:\s*|\s+(?:and|&)\s+/i);
    if (group.length > 1) {
      for (const term of group) {
        if (distinctive(term).some((word) => word.length > 2)) add(term.trim(), 4);
      }
    }
    for (const word of new Set(nameWords)) add(word, nameWords.length === 1 ? 4 : 2);
    const nearby = [...new Set(nameWords)].filter((word) => words.includes(word));
    if (nearby.length >= 2 && nameWords.length <= 6 && nearby.length / new Set(nameWords).size >= 2 / 3) {
      for (let start = 0; start < words.length; start += 1) {
        if (!nearby.includes(words[start])) continue;
        const overlap = nearby.filter((word) => words.slice(start, start + 10).includes(word));
        if (overlap.length >= 2 && overlap.length / nearby.length >= 2 / 3) {
          const key = overlap.join(" ");
          if ((hits.get(key)?.score || 0) < 4) hits.set(key, { term: overlap.join(" + "), words: overlap, score: 4 });
          break;
        }
      }
    }
    const evidence = [...hits.values()];
    if (evidence.length) matches.push({
      topic, unit, evidence, terms: evidence.map(({ term }) => term), score: Math.max(...evidence.map(({ score }) => score)),
    });
  }
  return matches.sort((a, b) => b.score - a.score || a.topic.name.localeCompare(b.topic.name));
}

function autoPaperMatches(suggestions) {
  return suggestions.filter((candidate) => candidate.evidence.some((hit) => hit.score >= 4 &&
    !suggestions.some((other) => other !== candidate && other.evidence.some((competing) =>
      competing.score >= hit.score && hit.words.every((word) => competing.words.includes(word))))));
}

function paperMatchState(question, subject) {
  const manual = question.topicIds;
  const automatic = question.autoTopicIds || [];
  const rejected = question.rejectedTopicIds || [];
  const candidates = suggestPaperTopics(question, subject);
  const suggestions = candidates.filter(({ topic }) => !rejected.includes(topic.id));
  const hasLinks = manual.length || automatic.length;
  const uncertain = suggestions.filter(({ topic, score }) =>
    !manual.includes(topic.id) && !automatic.includes(topic.id) && (!hasLinks || score >= 4));
  const status = manual.length ? "manual" : automatic.length ? "automatic" : uncertain.length ? "uncertain" : "unmatched";
  const state = manual.length || automatic.length ? "matched" : uncertain.length ? "ambiguous" : "unmatched";
  return { state, status, suggestions, uncertain };
}

function reanalysePaper(paper, subject) {
  for (const question of paper.questions) {
    const rejected = new Set(question.rejectedTopicIds || []);
    const suggestions = suggestPaperTopics(question, subject);
    // A rejected candidate remains competing evidence; rejection is not evidence
    // that another candidate should become automatic.
    question.autoTopicIds = autoPaperMatches(suggestions).map(({ topic }) => topic.id)
      .filter((id) => !question.topicIds.includes(id) && !rejected.has(id));
  }
}

function readQuestionLine(line, parent) {
  // Only an explicit question prefix or a leading numbered/subpart label starts a row.
  const numbered = line.match(/^(?:q(?:uestion)?\.?\s*)?(\d{1,3})\s*\(([a-z]|[ivxlcdm]{2,5})\)\s*[:.)-]?\s*(.*)$/i)
    || line.match(/^q(?:uestion)?\.?\s*(\d{1,3})\s*(?:[.:)-]\s*|\s+|$)(.*)$/i)
    || line.match(/^(\d{1,2})[.)]\s+(.*)$/);
  if (numbered) {
    return numbered.length === 4
      ? { number: numbered[1], subpart: numbered[2], text: numbered[3] }
      : { number: numbered[1], subpart: "", text: numbered[2] };
  }
  const part = line.match(/^(?:\(([a-z]|[ivxlcdm]{2,5})\)|([a-z])\))\s*(.*)$/i);
  if (part) return { number: parent, subpart: part[1] || part[2], text: part[3] };
  return null;
}

function readQuestionDetails(question, line) {
  const tag = line.match(/\s*[\[(]\s*(compulsory|optional)\s*[\])]/i);
  if (tag) {
    question.requirement = tag[1].toLowerCase();
    line = `${line.slice(0, tag.index)} ${line.slice(tag.index + tag[0].length)}`.trim();
  }
  const marks = line.match(/\s*(?:[\[(]\s*)?(\d+(?:\.\d+)?)\s+marks?\s*[\])]?\s*\.?$/i)
    || line.match(/\s*[\[(]\s*marks?\s*[:=]\s*(\d+(?:\.\d+)?)\s*[\])]\s*$/i)
    || line.match(/^marks?\s*[:=]\s*(\d+(?:\.\d+)?)$/i);
  if (marks) {
    question.marks = Number(marks[1]);
    line = line.slice(0, marks.index).trim();
  }
  return line;
}

function paperPdfLines(source) {
  const titles = new Map();
  for (const page of source.pages) {
    const first = page.rows[0];
    if (!first) continue;
    const key = normalizePaperText(pdfRowText(first));
    titles.set(key, (titles.get(key) || 0) + 1);
  }
  return source.pages.flatMap((page) => page.rows.map((row, index) => ({
    text: pdfRowText(row).trim(), x: row[0].x,
    header: index === 0 && page.number > 1 &&
      (titles.get(normalizePaperText(pdfRowText(row))) > 1 ||
        /^[A-Z]{2,8}-?\d{2,6}\s*[|–—-]/.test(pdfRowText(row))),
  })));
}

function paperInstructions(lines) {
  const text = lines.map((line) => line.text).join(" ").replace(/\s+/g, " ");
  const subject = text.match(/(?:subject|course|paper)\s+code\s*(?:&|and)\s*(?:name|title)\s*:\s*([A-Z]{2,8}-?\d{2,6}[A-Z]?)\s+(.+?)(?=\s+(?:program(?:me)?|branch|year|time|subject|course|max(?:imum)?)\b|$)/i);
  const separateName = lines.find(({ text }) => /^(?:subject|course|paper)\s+(?:name|title)\s*:/i.test(text));
  const separateCode = lines.find(({ text }) => /^(?:subject|course|paper)\s+code\s*:/i.test(text));
  const semester = text.match(/\bsem(?:ester)?\s*[-:]?\s*([ivxlcdm]+|\d{1,2})(?=\s|$)/i)?.[1];
  const semesterNumber = semester ? unitNumber(semester) : null;
  const attemptable = text.match(/\bmax(?:imum)?\.?\s*(?:marks?|score)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  const meta = {
    subjectCode: subject?.[1] || separateCode?.text.split(":").slice(1).join(":").trim() || "",
    subjectName: subject?.[2].trim() || separateName?.text.split(":").slice(1).join(":").trim() || "",
    semester: semesterNumber || null,
    examKey: /\bend[\s-]*sem(?:ester)?\b/i.test(text) ? "endSem" :
      /\bmid[\s-]*sem(?:ester)?\b/i.test(text) ? "midSem" : "",
    year: text.match(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(20\d{2})\b/i)?.[1] || "",
    academicSession: text.match(/\b(20\d{2}\s*[-–/]\s*(?:20\d{2}|\d{2}))\b/)?.[1] || "",
    maximumMarks: attemptable ? Number(attemptable[1]) : null,
    optionalPerMain: null,
  };
  const rules = new Map();
  const sentences = text.split(/\.(?=\s|$)/);
  for (const sentence of sentences) {
    const statement = sentence.match(/\b(?:parts?|subparts?)\s+((?:\(?[ivxlcdm]+\)\s*(?:,\s*|and\s*)?)+)(.+)/i);
    if (!statement) continue;
    const [ , labels, instruction] = statement;
    const optional = instruction.match(/\b(?:attempt|answer|choose)\s+any\s+(\d+)\b/i);
    if (optional) meta.optionalPerMain = Number(optional[1]);
    const requirement = /\bcompulsory\b/i.test(instruction) ? "compulsory" : optional ? "optional" : "unknown";
    const mark = instruction.match(/\b(?:carr(?:y|ies)|worth)\s*(\d+(?:\.\d+)?)\s*marks?\b/i);
    for (const label of labels.matchAll(/([ivxlcdm]+)\)/gi)) {
      rules.set(label[1].toLowerCase(), { requirement, marks: mark ? Number(mark[1]) : null });
    }
  }
  return { meta, rules };
}

function parsePaperQuestions(raw, layout) {
  const lines = layout || raw.split(/\r?\n/).map((text) => ({
    text: text.trim(), x: text.length - text.trimStart().length,
  }));
  const mainPattern = /^q(?:uestion)?\.?\s*(\d{1,3})\s*(?:[.:)-]\s*|\s+|$)(.*)$/i;
  const romanPattern = /^\(?([ivxlcdm]+)\)\s*(.*)$/i;
  const firstHeading = lines.findIndex(({ text }) => mainPattern.test(text));
  function romanPart(text) {
    const match = text.match(romanPattern);
    const number = match ? unitNumber(match[1]) : 0;
    return number > 0 && number <= 39 ? match : null;
  }
  const structured = firstHeading >= 0 && lines.slice(firstHeading).some(({ text }) => romanPart(text));
  const labelledPreamble = lines.findIndex(({ text }) => /^(?:section|part)\s+\w+|^q\.?\s*\d+/i.test(text));
  const hasExamHeader = lines.some(({ text }) => /(?:semester\s+examination|max(?:imum)?\.?\s*marks|subject\s+code)/i.test(text));
  const headerEnd = firstHeading >= 0 ? firstHeading : labelledPreamble >= 0 ? labelledPreamble : lines.length;
  const { meta, rules } = paperInstructions(lines.slice(0, headerEnd));
  const questions = [];
  let current = null;
  let parent = "";
  let stemX = 0;
  let nested = [];
  let section = "";
  let sourceUnit = "";
  let allCompulsory = false;
  const compulsorySections = new Set();
  const chooseSections = new Set();
  const unassigned = [];

  function addCurrent() {
    if (current?.text.trim() || (current && nested.length)) {
      const rule = rules.get(current.subpart.toLowerCase());
      if (rule) {
        if (current.marks === null) current.marks = rule.marks;
        if (current.requirement === "unknown") current.requirement = rule.requirement;
      }
      const bloom = current.text.match(/\[\s*(?:BL|Bloom(?:['’]s)?(?:\s+(?:taxonomy|level))?)\s*[:.-]?\s*(\d{1,2})\s*\]/i);
      if (bloom) {
        current.bloom = bloom[1];
        current.text = current.text.replace(bloom[0], "").trim();
      }
      const choiceCue = /\b(?:which of the following|best (?:described|classified)|multiple.choice|select (?:one|the correct)|choose the correct)\b/i.test(current.text);
      const shortChoice = current.marks !== null && current.marks <= 3 && nested.length >= 3 &&
        !/\b(?:write (?:statements|queries)|perform the following|steps to)\b/i.test(current.text);
      current.kind = nested.length >= 2 && (choiceCue || shortChoice) ? "mcq" :
        structured || nested.length || (current.marks ?? 0) >= 5 ? "long" : "unknown";
      if (current.kind === "mcq") current.options = nested;
      else current.tasks = nested;
      if (current.requirement === "unknown" && current.kind === "mcq" && /all\s+(?:mcqs|multiple.choice questions)\s+(?:are\s+)?compulsory/i.test(raw)) {
        current.requirement = "compulsory";
      }
      questions.push(current);
    }
    current = null;
    nested = [];
  }

  function begin(label, x) {
    addCurrent();
    if (label.number) parent = label.number;
    current = { ...newQuestion(), number: label.number, subpart: label.subpart, section, sourceUnit };
    current.text = readQuestionDetails(current, label.text);
    stemX = x;
  }

  for (const [index, item] of lines.entries()) {
    const line = item.text;
    if (!line || item.header || /^(?:page\s+\d|\d+\s*\/\s*\d+$|copyright\b)/i.test(line)) continue;
    if ((structured || hasExamHeader) && index < headerEnd && headerEnd !== lines.length) continue;
    if (!current && /^(?:\d+[.)]\s*)?(?:do not write\b|students (?:must|are expected)\b|this question paper consists\b|note\s*:\s*bl\b)/i.test(line)) continue;
    const heading = line.match(/^(?:section|part)\s*[-:]?\s*([a-z]|[ivxlcdm]+|\d+)\s*(?:[:–—.-]\s*.*)?$/i);
    const unit = line.match(/^unit\s*[-:]?\s*([ivxlcdm]+|\d+)\s*[:. -]*$/i);
    if (heading || unit) {
      addCurrent();
      parent = "";
      if (heading) {
        section = line;
        sourceUnit = "";
      } else sourceUnit = line;
      continue;
    }
    if (/^(?:all questions are compulsory|answer all questions|attempt all questions)[.!]?$/i.test(line)) {
      if (section) compulsorySections.add(section);
      else if (!current && !questions.length) allCompulsory = true;
      continue;
    }
    if (/^(?:attempt|answer)\s+any\b/i.test(line)) {
      chooseSections.add(section);
      continue;
    }
    if (/^(?:page\s+\d|\d+\s*\/\s*\d+$|(?:total|max(?:imum)?)\s+marks\b|(?:time|duration)\s*:|or\s*$)/i.test(line)) {
      continue;
    }

    const main = line.match(mainPattern);
    const roman = structured && parent ? romanPart(line) : null;
    const letter = line.match(/^\(?([a-z])\)\s*(.+)$/i);
    if (structured && main && !main[2]) {
      addCurrent();
      parent = main[1];
      continue;
    }
    const inner = current && letter && (!roman || item.x >= stemX + 6) &&
      (structured || item.x >= stemX + 6 || /\b(?:which of the following|choose|options?)\b/i.test(current.text));
    if (inner) {
      nested.push(`${letter[1]}) ${readQuestionDetails(current, letter[2])}`);
      continue;
    }
    if (roman) {
      begin({ number: parent, subpart: roman[1].toLowerCase(), text: roman[2] }, item.x);
      continue;
    }
    const label = readQuestionLine(line, parent);
    if (label) {
      begin(label, item.x);
    } else if (current) {
      const more = readQuestionDetails(current, line);
      if (more && nested.length) nested[nested.length - 1] += ` ${more}`;
      else if (more) current.text += `${current.text ? " " : ""}${more}`;
    } else unassigned.push(line);
  }
  addCurrent();
  for (const question of questions) {
    if (question.requirement === "unknown" && !chooseSections.has(question.section) &&
      (allCompulsory || compulsorySections.has(question.section))) {
      question.requirement = "compulsory";
    }
  }
  // Without a reliable boundary, retain the text as one unnumbered draft for review.
  if (!questions.length && unassigned.length) {
    questions.push({ ...newQuestion(), text: unassigned.join("\n"), section, sourceUnit });
    return { questions, meta, warnings: ["No reliable question numbers detected. Split or replace this draft as needed."] };
  }
  const warnings = unassigned.length ? ["Some text preceded a recognised question. Check the original text for anything to add."] : [];
  return { questions, meta, warnings };
}

function validOptionalMarks(value) {
  return value === null || (Number.isFinite(value) && value >= 0);
}

function validPaper(paper) {
  return isObject(paper) && hasText(paper.id) && hasText(paper.subjectId) &&
    exams.some(({ key }) => key === paper.examKey) &&
    /^\d{4}$/.test(paper.year) && typeof paper.year === "string" && hasText(paper.academicSession) &&
    (paper.maximumMarks === undefined || validOptionalMarks(paper.maximumMarks)) &&
    Array.isArray(paper.questions) && paper.questions.length > 0 && paper.questions.every((question) =>
      isObject(question) && hasText(question.id) && hasText(question.text) &&
      ["number", "subpart", "section", "sourceUnit"].every((key) => typeof question[key] === "string") &&
      ["unknown", "compulsory", "optional"].includes(question.requirement) &&
      validOptionalMarks(question.marks) && Array.isArray(question.topicIds) && question.topicIds.every(hasText) &&
      ["autoTopicIds", "rejectedTopicIds"].every((key) => question[key] === undefined ||
        (Array.isArray(question[key]) && question[key].every(hasText))) &&
      (question.kind === undefined || ["unknown", "mcq", "long"].includes(question.kind)) &&
      (question.bloom === undefined || typeof question.bloom === "string") &&
      ["options", "tasks"].every((key) => question[key] === undefined ||
        (Array.isArray(question[key]) && question[key].every(hasText))));
}

function prunePaperLinks(data) {
  if (!data.papers) return;
  const bySubject = new Map(data.subjects.map((subject) => [
    subject.id, new Set(paperTopicEntries(subject).map(({ topic }) => topic.id)),
  ]));
  data.papers = data.papers.filter((paper) => bySubject.has(paper.subjectId));
  for (const paper of data.papers) {
    const validIds = bySubject.get(paper.subjectId);
    for (const question of paper.questions) {
      question.topicIds = [...new Set(question.topicIds)].filter((id) => validIds.has(id));
      for (const field of ["autoTopicIds", "rejectedTopicIds"]) {
        if (question[field]) question[field] = [...new Set(question[field])].filter((id) => validIds.has(id));
      }
    }
  }
}

function comparablePaper(paper) {
  return JSON.stringify(paper.questions.map((question) =>
    normalizePaperText([question.text, ...(question.options || []), ...(question.tasks || [])].join(" "))));
}

function paperPriority(observed) {
  if (!observed) return "Not yet observed";
  if (observed >= 3) return "High";
  if (observed === 2) return "Medium";
  return "Low";
}

function emptyPaperStats(subject) {
  const topics = new Map();
  const units = new Map(subject.units.map((unit) => [unit.id, { unit, count: 0, knownCount: 0, marks: 0 }]));
  for (const { unit, topic } of paperTopicEntries(subject)) {
    topics.set(topic.id, { topic, unit, paperIds: new Set(), entries: [] });
  }
  return { topics, units };
}

function countPaperLinks(stats, ids, entry) {
  const linkedUnits = new Set();
  for (const id of new Set(ids)) {
    const match = stats.topics.get(id);
    if (!match) continue;
    match.paperIds.add(entry.paper.id);
    match.entries.push(entry);
    linkedUnits.add(match.unit.id);
  }
  for (const unitId of linkedUnits) {
    const unit = stats.units.get(unitId);
    unit.count += 1;
    if (entry.question.marks !== null) {
      unit.knownCount += 1;
      unit.marks += entry.question.marks;
    }
  }
}

function analyzePapers(papers, subject, examKey) {
  const selected = papers.filter((paper) => paper.subjectId === subject.id && paper.examKey === examKey);
  const linked = emptyPaperStats(subject);
  const confirmed = emptyPaperStats(subject);
  const provisional = emptyPaperStats(subject);
  const matchCounts = { manual: 0, automatic: 0, uncertain: 0, unmatched: 0 };

  let questionCount = 0;
  const review = [];
  for (const paper of selected) {
    for (const question of paper.questions) {
      questionCount += 1;
      const entry = { paper, question };
      const match = paperMatchState(question, subject);
      matchCounts[match.status] += 1;
      if (match.status !== "manual" || question.autoTopicIds?.length) review.push({ ...entry, status: match.status });
      countPaperLinks(linked, [...question.topicIds, ...(question.autoTopicIds || [])], entry);
      countPaperLinks(confirmed, question.topicIds, entry);
      countPaperLinks(provisional, match.uncertain.map(({ topic }) => topic.id), entry);
    }
  }

  for (const [id, result] of linked.topics) {
    result.appearances = result.paperIds.size;
    result.confirmedAppearances = confirmed.topics.get(id).paperIds.size;
    result.automaticAppearances = new Set(result.entries.filter(({ question }) =>
      question.autoTopicIds?.includes(id)).map(({ paper }) => paper.id)).size;
    result.percentage = selected.length ? Math.round(100 * result.appearances / selected.length) : 0;
    result.priority = paperPriority(result.appearances);
  }
  return { papers: selected, paperCount: selected.length, questionCount, ...linked, confirmed, provisional, matchCounts, review };
}

function paperMarks(paper) {
  const known = paper.questions.filter((question) => question.marks !== null);
  return { offered: known.reduce((total, question) => total + question.marks, 0), known: known.length };
}
