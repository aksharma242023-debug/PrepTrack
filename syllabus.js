"use strict";

const unitHeadingPattern = /^unit\s*[-–—.]?\s*(\d+|[ivxlcdm]+)(?=$|[\s.:)\-–—])\s*[:.)\-–—]?\s*(.*)$/i;
const experimentHeadingPattern = /^experiment(?:\s*(?:no\.?\s*)?[-:.]?\s*(\d+|[ivxlcdm]+)(?=$|[\s.:)\-–—]))?\s*[:.)\-–—]?\s*(.*)$/i;
const courseCodePattern = /^[A-Z]{2,8}-?\d{2,6}[A-Z]?$/;

function importKey(text) {
  return text.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

function codeKey(text) {
  return importKey(text).replace(/[\s-]/g, "");
}

function unitNumber(value) {
  if (/^\d+$/.test(value)) return Number(value);
  const roman = value.toUpperCase();
  if (!/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(roman)) return 0;
  const values = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  return [...roman].reduce((total, letter, index) => {
    const current = values[letter];
    return total + (current < values[roman[index + 1]] ? -current : current);
  }, 0);
}

function matchUnitHeading(line) {
  const match = line.match(unitHeadingPattern);
  if (!match) return null;
  const number = unitNumber(match[1]);
  return number > 0 && number <= 99 ? { number, title: match[2] } : null;
}

function syllabusUnitKey(name) {
  const heading = matchUnitHeading(name.trim());
  const experiment = name.trim().match(experimentHeadingPattern);
  const number = experiment?.[1] ? unitNumber(experiment[1]) : 0;
  if (number) return `experiment:${number}`;
  return heading ? `number:${heading.number}` : importKey(name);
}

function newImportSubject(name = "", code = "") {
  return { name, code, type: "theory", semester: "", teachingHours: null, destination: "", include: true, units: [] };
}

function parseSyllabus(sources) {
  const subjects = [];
  const warnings = [];
  const unassigned = [];

  for (const source of sources) {
    const table = parseSyllabusTable(source);
    if (table) {
      subjects.push(table.subject);
      warnings.push(...table.warnings);
      continue;
    }
    let subject = null;
    let unit = null;
    let unlabelledTopics = false;

    function startSubject(name, code = "") {
      subject = newImportSubject(name, code);
      subjects.push(subject);
      unit = null;
    }

    for (const page of source.pages) {
      const location = `${source.name}, page ${page.number}`;
      for (const rawLine of page.text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        const named = line.match(/^(?:subject|course|paper)(?:\s+(?:name|title))?\s*[:–—-]\s*(.+)$/i);
        const code = line.match(/^(?:subject|course|paper)\s+code\s*[:–—-]\s*(.+)$/i);
        const combined = line.match(/^([A-Z]{2,8}-?\d{2,6}[A-Z]?)\s*[:–—|]\s*(\S.*)$/)
          || line.match(/^([A-Z]{2,8}-?\d{2,6}[A-Z]?)\s+-\s+(\S.*)$/);
        const heading = matchUnitHeading(line);
        const experiment = line.match(experimentHeadingPattern);

        if (named || combined) {
          const parts = named ? named[1].split("|") : [combined[2], combined[1]];
          const name = parts[0].trim();
          const detectedCode = parts.length === 2 ? parts[1].trim() : "";
          if (subject && !subject.name && subject.units.length === 0) {
            subject.name = name;
            if (detectedCode) subject.code = detectedCode;
          } else {
            startSubject(name, detectedCode);
          }
          continue;
        }

        if (code || (!unit && courseCodePattern.test(line))) {
          const detectedCode = code ? code[1].trim() : line;
          if (!subject || unit || (subject.code && codeKey(subject.code) !== codeKey(detectedCode))) {
            startSubject("", detectedCode);
          } else {
            subject.code = detectedCode;
          }
          continue;
        }

        if (heading || experiment?.[1]) {
          const number = heading?.number || unitNumber(experiment[1]);
          const name = heading ? heading.title : experiment[2];
          // Restarting unit numbers often means a new subject without a readable heading.
          const previous = subject?.units.at(-1);
          if (heading && previous && number <= previous.number &&
              (number !== previous.number || importKey(name) !== importKey(previous.name))) {
            warnings.push(`${location}: unit numbering restarted. Check the new subject boundary.`);
            startSubject();
          }
          if (!subject) startSubject();
          if (experiment) subject.type = "practical";
          unit = { name, number, topics: [], include: true };
          subject.units.push(unit);
          continue;
        }

        const bullet = line.match(/^(?:[•●▪*–-]|\d+[.)])\s+(.+)$/);
        if (/^(?:page\s+\d+|\d+\s*\/\s*\d+|(?:syllabus|semester|copyright)\b.*)$/i.test(line)) continue;
        if (!unit) {
          warnings.push(`${location}: not assigned: ${line}`);
          unassigned.push(line);
        } else {
          if (!bullet) unlabelledTopics = true;
          unit.topics.push(bullet ? bullet[1].trim() : line);
        }
      }
    }
    if (unlabelledTopics) warnings.push(`${source.name}: unbulleted lines in units were kept as possible topics. Review line wraps and headings.`);
  }

  for (const subject of subjects) {
    if (!subject.name) warnings.push("Subject name not detected. Enter a name or choose an existing subject for that section.");
    if (subject.units.length === 0) warnings.push(`${subject.name || subject.code || "Unnamed subject"}: no units detected.`);
  }
  return { subjects, warnings, unassigned };
}

function findImportSubject(subjects, draft) {
  if (draft.destination) {
    const destination = subjects.find((subject) => subject.id === draft.destination);
    if (!destination) throw new Error("A selected subject no longer exists. Reopen the preview and select it again.");
    return destination;
  }

  const names = subjects.filter((subject) => importKey(subject.name) === importKey(draft.name));
  const codes = draft.code ? subjects.filter((subject) => codeKey(subject.code) === codeKey(draft.code)) : [];
  const conflict = codes.length > 1 || names.length > 1 ||
    (codes.length && names.length && codes[0] !== names[0]) ||
    (names[0]?.code && draft.code && codeKey(names[0].code) !== codeKey(draft.code));
  if (conflict) {
    throw new Error(`“${draft.name}” matches conflicting records. Choose the existing subject explicitly or correct the name and code.`);
  }
  return codes[0] || names[0];
}

function findImportUnits(subject, name, draft) {
  const key = syllabusUnitKey(name);
  const exact = subject.units.filter((unit) => syllabusUnitKey(unit.name) === key);
  if (exact.length) return exact;

  // A reviewed number is not necessarily printed on the source row. On re-import,
  // look past that number rather than creating another copy of the same section.
  return subject.units.filter((unit) => {
    if (subject.type === "practical") {
      const incomingNumber = name.match(experimentHeadingPattern)?.[1];
      const existingNumber = unit.name.match(experimentHeadingPattern)?.[1];
      return (!existingNumber || !incomingNumber) && draft.topics.length > 0 &&
        importKey(unit.topics.map((topic) => topic.name).join("\n")) === importKey(draft.topics.join("\n"));
    }
    const incoming = matchUnitHeading(name);
    const existing = matchUnitHeading(unit.name);
    return Boolean(incoming) !== Boolean(existing) &&
      importKey(incoming?.title || name) === importKey(existing?.title || unit.name);
  });
}

function mergeSyllabus(currentSubjects, drafts) {
  // Try the complete merge on a copy. A conflict must not leave half an import behind.
  const subjects = structuredClone(currentSubjects);
  const result = { subjects, addedSubjects: 0, addedUnits: 0, addedTopics: 0, skippedTopics: 0 };
  for (const draft of drafts) {
    if (!draft.include) continue;
    if (!draft.destination && !draft.name.trim()) throw new Error("Name each included subject or select an existing subject.");
    let subject = findImportSubject(subjects, draft);
    if (subject && subject.type !== draft.type) {
      throw new Error(`“${subject.name}” is already classified as ${subject.type}. Match that type in the preview or edit the existing subject first.`);
    }
    if (!subject) {
      subject = makeSubject(draft.name.trim(), draft.code.trim(), draft.type);
      subject.units = [];
      subjects.push(subject);
      result.addedSubjects += 1;
    }
    if (draft.teachingHours != null && subject.teachingHours == null) subject.teachingHours = draft.teachingHours;

    const numbered = new Set();
    const orderedUnits = [...draft.units].sort((a, b) =>
      (a.number || a.suggestedNumber || Infinity) - (b.number || b.suggestedNumber || Infinity));
    for (const draftUnit of orderedUnits) {
      if (!draftUnit.include) continue;
      const name = importSectionName(draftUnit, draft.type);
      if (!name) throw new Error("Name each included unit or exclude it.");
      if (draft.type === "practical" && draftUnit.number) {
        if (numbered.has(draftUnit.number)) throw new Error(`Experiment ${draftUnit.number} appears more than once. Review its number or exclude the duplicate row.`);
        numbered.add(draftUnit.number);
      }
      const matches = findImportUnits(subject, name, draftUnit);
      if (matches.length > 1) throw new Error(`“${subject.name}” has multiple matching sections for “${name}”. Resolve the duplicate sections first.`);
      let unit = matches[0];
      if (!unit) {
        unit = makeUnit(name);
        subject.units.push(unit);
        result.addedUnits += 1;
      }
      if (draftUnit.teachingHours != null && unit.teachingHours == null) unit.teachingHours = draftUnit.teachingHours;

      const topics = new Set(unit.topics.map((topic) => importKey(topic.name)));
      for (const name of draftUnit.topics) {
        const key = importKey(name);
        if (topics.has(key)) {
          result.skippedTopics += 1;
        } else {
          unit.topics.push(makeTopic(name.trim()));
          topics.add(key);
          result.addedTopics += 1;
        }
      }
    }
  }
  return result;
}

function importSectionName(unit, type) {
  const title = unit.name.trim();
  if (unit.number) {
    const label = type === "practical" ? "Experiment" : "Unit";
    return title ? `${label} ${unit.number}: ${title}` : `${label} ${unit.number}`;
  }
  if (!title && type === "practical" && unit.topics.length) {
    // Keep unnumbered experiments distinct and make re-importing the same row safe.
    const description = unit.topics[0].replace(/^\d+[.)]\s+/, "");
    return `Unnumbered experiment: ${description.split(/[:.!?]\s/)[0]}`;
  }
  return title;
}
