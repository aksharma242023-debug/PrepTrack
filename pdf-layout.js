"use strict";

function pdfRows(items) {
  const parts = items.filter((item) => item.str?.trim()).map((item) => ({
    text: item.str.trim(), x: item.transform[4], y: item.transform[5], width: item.width,
  }));
  parts.sort((a, b) => b.y - a.y);
  const rows = [];
  for (const part of parts) {
    const previous = rows.at(-1);
    if (previous && Math.abs(previous[0].y - part.y) <= 1.5) previous.push(part);
    else rows.push([part]);
  }
  return rows.map((row) => row.sort((a, b) => a.x - b.x));
}

function pdfRowText(row) {
  let text = "";
  let previous;
  for (const part of row) {
    const gap = previous ? part.x - previous.x - previous.width : 0;
    if (previous && (gap > 1 || !/^[’'¶]|^s\b/.test(part.text))) text += " ";
    text += part.text;
    previous = part;
  }
  return text.replace(/¶(?=s\b)/g, "’").replace(/±[\x00-\x1f]*/g, "–").replace(/[\x00-\x1f]/g, " ");
}

function unwrapTableLabel(lines, width) {
  let label = "";
  let previousWidth = 0;
  for (const line of lines) {
    const text = pdfRowText(line).trim();
    // A lowercase fragment after a nearly full line often completes a clipped word.
    const fragment = /^[a-z]{1,5}(?=[\s)]|$)/.exec(text)?.[0];
    const joined = fragment && previousWidth >= width * 0.88 &&
      !/^(a|an|and|as|by|for|in|of|on|or|the|to|with)$/i.test(fragment) && /[a-z]$/i.test(label);
    label += label && !joined && !/^\)/.test(text) ? ` ${text}` : text;
    previousWidth = line.at(-1).x + line.at(-1).width - line[0].x;
  }
  return label.replace(/\b(And|To|Of)\b/g, (word) => word.toLowerCase()).trim();
}

function splitTheoryTopics(text) {
  // Keep punctuation inside parentheses and numeric commas; list separators outside
  // those contexts are useful in theory, but can change instructions in a lab.
  const topics = [];
  let depth = 0;
  let current = "";
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if ("([{".includes(character)) depth += 1;
    if (")]}".includes(character)) depth = Math.max(0, depth - 1);
    const numericComma = character === "," && /\d/.test(text[index - 1] || "") && /^\s*\d/.test(text.slice(index + 1));
    if (!depth && (character === ";" || (character === "," && !numericComma))) {
      if (current.trim()) topics.push(current.trim());
      current = "";
    } else current += character;
  }
  if (current.trim()) topics.push(current.trim());
  return topics;
}

function isSyllabusTableHeader(row) {
  return /^(?:unit|experiment|section)\b.*(?:topic|content|description)\b.*(?:duration|hours)\b/i.test(pdfRowText(row));
}

function parseSyllabusTable(source) {
  const pages = source.pages.filter((page) => page.rows?.length);
  const firstTable = pages.find((page) => page.rows.some(isSyllabusTableHeader));
  if (!firstTable) return null;

  const headingIndex = firstTable.rows.findIndex(isSyllabusTableHeader);
  const header = firstTable.rows.slice(0, headingIndex).map(pdfRowText);
  const codeIndex = header.findLastIndex((line) => courseCodePattern.test(line.trim()));
  const named = header.findLast((line) => /^(?:subject|course|paper)\s+(?:name|title)\s*:/i.test(line));
  const title = named ? named.split(":").slice(1).join(":").trim() : codeIndex > 0 ? header[codeIndex - 1] : "";
  const subject = newImportSubject(title, codeIndex >= 0 ? header[codeIndex].trim() : "");
  subject.semester = header.join(" ").match(/\b(?:year\s*\/\s*sem(?:ester)?|semester|sem)\s*[:.-]?\s*(\d{1,2})\b/i)?.[1] || "";
  const detection = [];
  const warnings = [];
  const columns = firstTable.rows[headingIndex];
  const descriptionX = columns.find((part) => /\b(?:topic|content|description)\b/i.test(part.text))?.x;
  const hoursX = columns.find((part) => /\b(?:duration|hours)\b/i.test(part.text))?.x;
  if (!descriptionX || !hoursX) return null;

  for (const page of pages.slice(pages.indexOf(firstTable))) {
    const rows = page.rows.slice(page.rows.findIndex(isSyllabusTableHeader) + 1);
    let group = null;
    for (const row of rows) {
      const text = pdfRowText(row);
      if (/^(?:copyright|page\s+\d|total\b|syllabus\s*$)/i.test(text)) break;
      const duration = row.filter((part) => part.x >= hoursX - 3);
      const hours = pdfRowText(duration).match(/^(\d+(?:\.\d+)?)(?:\s*(?:hours?|hrs?))?$/i);
      if (hours && row.some((part) => part.x < descriptionX)) {
        group = { hours: Number(hours[1]), labels: [], body: [], page: page.number };
        detection.push(group);
      }
      if (!group) continue;
      const label = row.filter((part) => part.x < descriptionX);
      const body = row.filter((part) => part.x >= descriptionX && part.x < hoursX - 3);
      if (label.length) group.labels.push(label);
      if (body.length) group.body.push(pdfRowText(body));
    }
  }
  if (!detection.length) return null;

  const labelWidth = Math.max(...detection.flatMap((row) => row.labels.map((line) =>
    line.at(-1).x + line.at(-1).width - line[0].x)));
  const labels = detection.map((row) => unwrapTableLabel(row.labels, labelWidth));
  subject.type = labels.some((label) => /^experiments?\b/i.test(label)) ||
    /\b(?:lab|practical|laboratory)\s*$/i.test(subject.name) ? "practical" : "theory";
  subject.teachingHours = detection.reduce((total, row) => total + row.hours, 0);

  for (const [index, row] of detection.entries()) {
    const label = labels[index];
    const section = matchUnitHeading(label);
    const experiment = label.match(experimentHeadingPattern);
    const number = section?.number || (experiment?.[1] ? unitNumber(experiment[1]) : null);
    const description = row.body.join(" ").trim();
    const sourceTitle = section?.title || experiment?.[2] || (!experiment && !section ? label : "");
    const name = sourceTitle.replace(/^\(|\)$/g, "").trim();
    const unit = {
      name: name || (subject.type === "theory" ? "Untitled section" : ""),
      number, include: true, teachingHours: row.hours,
      topics: subject.type === "practical" ? (description ? [description] : []) : splitTheoryTopics(description),
    };
    if (subject.type === "practical") {
      const descriptionNumber = Number(description.match(/^(\d+)[.)]\s/)?.[1]) || null;
      if (number && descriptionNumber && descriptionNumber !== number) {
        warnings.push(`Experiment ${number}: description begins with ${descriptionNumber}. Both labels are preserved for review.`);
      }
      if (/[,;]\s*\d+[.)]\s/.test(description)) {
        warnings.push(`Experiment ${number || "without a number"}: description contains another numbered task; review the source text.`);
      }
      if (!number && descriptionNumber) unit.suggestedNumber = descriptionNumber;
    }
    if (!number) unit.issue = "The source row has no explicit number.";
    if (!label || !description) warnings.push(`${source.name}, page ${row.page}: a table row has a missing title or description.`);
    subject.units.push(unit);
  }

  const numbers = new Set(subject.units.map((unit) => unit.number).filter(Boolean));
  for (const unit of subject.units.filter((unit) => !unit.number)) {
    if (!unit.suggestedNumber && subject.units.filter((item) => !item.number).length === 1) {
      unit.suggestedNumber = Array.from({ length: numbers.size + 1 }, (_, index) => index + 1)
        .find((number) => !numbers.has(number));
    }
    warnings.push(`${unit.name || "Experiment"}: missing explicit number.${unit.suggestedNumber ? ` Suggested ${unit.suggestedNumber} for review only.` : ""}`);
  }
  for (const [index, unit] of subject.units.entries()) {
    const earlier = subject.units.slice(0, index);
    if (unit.number && earlier.some((item) => item.number === unit.number)) {
      warnings.push(`Number ${unit.number} appears on multiple rows. Review their numbers before importing.`);
    }
    const value = importKey(unit.topics.join(" "));
    const repeated = earlier.find((item) => {
      const other = importKey(item.topics.join(" "));
      return other && (value.startsWith(other) || other.startsWith(value));
    });
    if (subject.type === "practical" && value && repeated) {
      warnings.push(`Experiments ${unit.number || "unnumbered"} and ${repeated.number || "unnumbered"} share description text. Both rows were kept.`);
    }
  }
  subject.units.sort((a, b) =>
    (a.number || a.suggestedNumber || Infinity) - (b.number || b.suggestedNumber || Infinity));
  return { subject, warnings };
}
