"use strict";

// Sessions are a view of the saved tasks. Never move a step ahead of its dependencies.
function sessionPhase(task, foundations) {
  if (task.kind === "question") {
    return ["Needs Revision", "Prepared"].includes(task.initial) ? "Revise" : "Practise";
  }
  if (foundations.has(task.id)) return "Foundation";
  return "Learn";
}

function describeSession(session, strategy) {
  const names = [...session.concepts];
  const focus = names.slice(0, 2).join(" and ") || session.unit;
  const title = names.length > 2 ? names[0] + " through " + names.at(-1) : focus;
  const last = session.items.at(-1).source;
  const goal = last?.unlocks?.find(s => s.topic)?.title;
  session.title = session.phase + " · " + title;
  session.objective = {
    Foundation: goal ? "Build the concepts needed for " + goal + "." : "Explain how these concepts fit together.",
    Learn: strategy === "revise" ? "Recall the key ideas and check any gaps before practice." :
      session.practice.size ? "Explain the concepts, then try the linked questions." : "Explain the key ideas in your own words.",
    "Learn → Practise": "Explain the concept, then apply it to the linked questions.",
    Practise: "Solve these questions without notes, then mark the answers you can reproduce.",
    Revise: "Recall the answers from memory and check what you missed.",
  }[session.phase];
}

function studySessions(plan, sources) {
  const foundations = new Set();
  for (const choice of plan.settings.choices) {
    for (const edge of choice.edges || []) {
      if (sources.get(edge.after)?.topic) foundations.add(edge.before);
    }
  }
  // Use the actual bank links even after a topic has been completed.
  const questions = new Map();
  const concepts = new Map();
  for (const q of new Set(sources.values())) {
    if (!q.group) continue;
    const linked = new Set();
    for (const entry of q.group.entries) {
      for (const { topic } of entry.links) {
        if (!sources.get(topic.id)?.topic) continue;
        linked.add(topic.name);
        if (!questions.has(topic.id)) questions.set(topic.id, new Set());
        questions.get(topic.id).add(q);
      }
    }
    concepts.set(q, linked);
  }

  const days = new Map(), placed = new Set(), pending = [], aside = [];
  for (const task of plan.tasks) {
    const source = currentStudySource(sources, task);
    const done = studyFinished(task, source);
    const item = { task, source, done };
    if (source && (!done || source.status === "Prepared")) placed.add(source);
    if (!task.date) {
      aside.push(item);
      continue;
    }
    if (!days.has(task.date)) days.set(task.date, { date: task.date, sessions: [], minutes: 0, count: 0, done: 0 });
    const day = days.get(task.date);
    item.index = day.count++;
    day.minutes += task.minutes;
    if (done) day.done++;

    const phase = sessionPhase(task, foundations);
    const unit = source?.unit || task.unit;
    let session = day.sessions.at(-1);
    // Keep natural boundaries between days, units and learning goals. A long
    // individual task stays intact, even when it exceeds the grouping target.
    const linkedPractice = phase === "Practise" && session?.practice.has(source) &&
      ["Learn", "Learn → Practise"].includes(session.phase);
    if (!session || session.subjectId !== task.subjectId || session.unitId !== source?.unitId ||
        session.unit !== unit || (session.phase !== phase && !linkedPractice) || session.minutes + task.minutes > 60 ||
        session.items.length >= 5) {
      session = { phase, subjectId: task.subjectId, subject: source?.subject || task.subject,
        unit, unitId: source?.unitId, items: [], minutes: 0, done: 0, concepts: new Set(), practice: new Set() };
      day.sessions.push(session);
    } else if (linkedPractice) {
      session.phase = "Learn → Practise";
    }
    session.items.push(item);
    session.minutes += task.minutes;
    if (done) session.done++;
    if (task.kind === "topic") {
      session.concepts.add(source?.title || task.title);
      for (const q of questions.get(task.id) || []) session.practice.add(q);
    } else {
      for (const name of concepts.get(source) || []) session.concepts.add(name);
    }
  }
  for (const day of days.values()) {
    for (const session of day.sessions) describeSession(session, plan.settings.strategy);
  }
  const omitted = new Set(plan.omitted.map(id => sources.get(id)));
  const revision = plan.settings.strategy ? plan.settings.strategy === "revise" : plan.settings.mode === "last";
  for (const source of new Set(sources.values())) {
    if (placed.has(source) || (source.status === "Prepared" && !(revision && source.group))) continue;
    const reason = omitted.has(source) ? "Removed from plan" :
      source.date && source.date < planDate() ? "Exam date passed" :
      source.requires?.some(s => !placed.has(s)) ? "Needs earlier concepts" : "Outside available time";
    pending.push({ source, reason });
  }
  return { days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)), aside, pending };
}

function planningSummary(view, warnings) {
  const parts = [];
  const missed = view.days.filter(d => d.date < planDate()).reduce((n, d) => n + d.count - d.done, 0);
  if (missed) parts.push(quantity(missed, "earlier task") + " unfinished");

  if (warnings.some(w => /date/.test(w))) parts.push("check exam dates");
  if (warnings.some(w => /unit|scope/.test(w))) parts.push("check unit coverage");
  return parts.join(" · ");
}
