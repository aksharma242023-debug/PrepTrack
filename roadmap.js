"use strict";

const studyStrategies = { learn: "Learn from Scratch", score: "Score Focused", revise: "Quick Revision" };

function universityPattern(examKey, units) {
  return { mains: examKey === "midSem" ? 3 : 5, marks: 20, short: 2, shortMarks: 2,
    offered: 3, attempt: 2, longMarks: 8, weights: units.map(u => ({ id: u.id, marks: 20 })) };
}

function studyDeadline(data, settings, subject, choice) {
  const date = subject.exams[settings.examKey].paperDate || choice.assumed;
  const start = data.exams[settings.examKey].startDate;
  return date || (settings.strategy && start && daysUntil(start) >= 0 ? start : null);
}

function studyWindow(data, settings) {
  if (settings.mode === "last") return 1;
  let days = 1;
  for (const choice of settings.choices) {
    const subject = data.subjects.find(s => s.id === choice.id);
    const date = subject && studyDeadline(data, settings, subject, choice);
    if (date) days = Math.max(days, daysUntil(date) + 1);
  }
  return Math.min(days, 365);
}

// Suggestions require unique, exact topic names. The student chooses which edges to add.
function suggestedSteps(topics) {
  const chains = [
    [["functional dependencies", "functional dependency"], ["candidate keys", "candidate key"],
      ["normal forms"], ["bcnf", "boyce-codd normal form"]],
    [["arrays"], ["stack fundamentals", "introduction to stacks"], ["stack operations"], ["expression evaluation"]],
  ];
  const suggestions = [];
  for (const chain of chains) {
    let before;
    for (const names of chain) {
      const hits = topics.filter(t => names.includes(t.name.trim().toLowerCase()));
      const after = hits.length === 1 ? hits[0] : null;
      if (before && after) suggestions.push({ before: before.id, after: after.id });
      before = after;
    }
  }
  return suggestions;
}

// Kahn's algorithm. Each completed node unlocks the next nodes in the chain.
function learningOrder(ids, edges) {
  const counts = new Map(ids.map(id => [id, 0]));
  const children = new Map(ids.map(id => [id, []]));
  for (const { before, after } of edges) {
    if (!counts.has(before) || !counts.has(after)) continue;
    children.get(before).push(after);
    counts.set(after, counts.get(after) + 1);
  }
  const order = ids.filter(id => !counts.get(id));
  for (const id of order) {
    for (const child of children.get(id)) {
      counts.set(child, counts.get(child) - 1);
      if (!counts.get(child)) order.push(child);
    }
  }
  if (order.length !== ids.length) throw Error("Circular prerequisites. Remove a link that leads back to an earlier topic.");
  return order;
}

function validStudyEdges(edges) {
  if (!Array.isArray(edges) || !edges.every(e => isObject(e) && hasText(e.before) && hasText(e.after))) return false;
  try {
    learningOrder([...new Set(edges.flatMap(e => [e.before, e.after]))], edges);
    return true;
  } catch {
    return false;
  }
}

function validStudyPreferences(items) {
  return Array.isArray(items) && items.every(item => isObject(item) && hasText(item.id) &&
    exams.some(e => e.key === item.examKey) && validStudyEdges(item.edges) &&
    (item.pattern === null || validPattern(item.pattern)));
}

function connectStudySteps(sources, settings, warnings, data) {
  // Remember known parents outside a narrowed scope without scheduling them.
  const graph = new Map(sources);
  for (const choice of settings.choices) {
    if (!choice.edges?.length) continue;
    const subject = data.subjects.find(s => s.id === choice.id);
    const parents = new Set(choice.edges.map(e => e.before));
    for (const unit of subject?.units || []) {
      for (const topic of unit.topics) {
        if (parents.has(topic.id) && !graph.has(topic.id)) {
          graph.set(topic.id, { id: topic.id, topic, title: topic.name, subjectId: subject.id, outside: true });
        }
      }
    }
  }
  const all = [...new Set(graph.values())];
  const topics = all.filter(s => s.topic);
  const edges = [];
  const parents = new Map();
  for (const s of all) {
    parents.set(s, new Set());
    s.requires = [];
    s.unlocks = [];
    s.strategy = settings.strategy;
  }
  function connect(before, after) {
    if (!before?.topic || !after || before.subjectId !== after.subjectId ||
        parents.get(after).has(before)) return;
    parents.get(after).add(before);
    edges.push({ before: before.id, after: after.id });
  }
  for (const c of settings.choices) {
    for (const edge of c.edges || []) {
      const before = graph.get(edge.before), after = graph.get(edge.after);
      if (after?.topic && after.subjectId === c.id) {
        if (before?.topic) connect(before, after);
        if (!before || (before.outside && !before.topic.complete && !after.outside)) warnings.push("Check the prerequisite outside the current syllabus scope for " + after.title + ".");
      }
    }
  }
  for (const s of all) {
    if (!s.group) continue;
    for (const entry of s.group.entries) {
      for (const link of entry.links) connect(sources.get(link.topic.id), s);
    }
  }
  topics.forEach((s, index) => { s.position = index; });
  const order = learningOrder(all.map(s => s.id), edges).map(id => graph.get(id));
  // Walk the full graph first. A completed intermediate step passes on its
  // unresolved parents so that an earlier gap cannot disappear from the chain.
  for (const s of order) {
    const needed = new Set();
    for (const prior of parents.get(s)) {
      if (prior.topic.complete) {
        for (const earlier of prior.requires) needed.add(earlier);
      } else needed.add(prior);
    }
    s.requires = [...needed];
    if (!s.topic?.complete) for (const prior of needed) prior.unlocks.push(s);
  }
  return order.filter(s => !s.outside);
}

// Pass the value of a practice goal back through the topics needed to reach it.
function roadmapScores(order, day, strategy) {
  const scores = new Map();
  for (const s of order) {
    if (s.status === "Prepared" && (s.topic || strategy !== "revise")) continue;
    let score = studyPriority(s, day, strategy === "revise");
    if (strategy === "learn") {
      if (s.topic) score += 120 - s.position / (order.length + 1) - (s.observed ? 0 : 12);
      else if (s.group.entries.some(e => e.links.length)) score += 75;
    }
    if (strategy === "revise" && s.group) {
      if (s.status === "Needs Revision") score += 120;
      if (s.status === "Prepared") score += 95;
      if (s.status === "In Progress") score += 50;
    }
    scores.set(s, score);
  }
  for (const s of [...order].reverse()) {
    if (!scores.has(s)) continue;
    // A popular question must not pull a beginner past the syllabus foundations.
    if (strategy === "learn" && s.group) continue;
    for (const prior of s.requires) scores.set(prior, Math.max(scores.get(prior) || 0, scores.get(s)));
  }
  return scores;
}

function roadmapReason(s) {
  const reasons = [];
  if (s.topic) {
    const next = s.unlocks.find(child => child.topic);
    if (next) reasons.push("Required before studying " + next.title);
    else if (s.unlocks.length) reasons.push("Learn this concept before related practice");
    else reasons.push(s.observed ? "Unfinished syllabus concept" : "Unfinished topic · no linked PYQ");
  } else {
    if (s.status === "Needs Revision") reasons.push("You marked this for revision");
    if (s.status === "Prepared") reasons.push("Recall a prepared answer");
    if (s.group.appearances > 1) reasons.push("Appeared in " + s.group.appearances + " papers");
    if (!reasons.length) reasons.push(s.status === "In Progress" ? "Finish your practice" :
      s.marks ? "Practise a " + s.marks + "-mark question" : "Practise an unfinished question");
    if (s.target) reasons.push("Fits your pattern");
  }
  if (s.date) reasons.push("Study by " + s.date);
  return reasons.join(" · ");
}
