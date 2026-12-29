"use strict";

function planDate(offset = 0) {
  return new Date(todayAtUtcMidnight() + offset * millisecondsPerDay).toISOString().slice(0, 10);
}

function planLimit(value, max, min = 1) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function validPattern(p) {
  return isObject(p) && [p.mains, p.marks, p.short, p.shortMarks, p.offered, p.attempt, p.longMarks]
    .every(n => planLimit(n, 1000, 0)) && p.mains > 0 && p.marks > 0 &&
    p.attempt <= p.offered && (!p.short || p.shortMarks) && (!p.offered || p.longMarks) &&
    p.short * p.shortMarks + p.attempt * p.longMarks <= p.marks &&
    Array.isArray(p.weights) && p.weights.every(w => isObject(w) && hasText(w.id) && planLimit(w.marks, 10000));
}

function validPlanSettings(s) {
  return isObject(s) && (s.strategy === undefined || (typeof s.strategy === "string" && Object.hasOwn(studyStrategies, s.strategy))) &&
    ["scheduled", "last"].includes(s.mode) && planLimit(s.days, 365) &&
    (s.mode !== "last" || s.days === 1) && planLimit(s.minutes, 1440) &&
    ["quick", "standard", "deep"].includes(s.depth) && typeof s.cover === "boolean" &&
    exams.some(e => e.key === s.examKey) && Array.isArray(s.choices) && s.choices.length > 0 &&
    s.choices.every(c => isObject(c) && hasText(c.id) && isValidDate(c.assumed) &&
      (c.edges === undefined || validStudyEdges(c.edges)) && (c.pattern === null || validPattern(c.pattern))) && new Set(s.choices.map(c => c.id)).size === s.choices.length;
}

function validStudyPlan(plan) {
  if (!isObject(plan) || !plan.start || !isValidDate(plan.start) || !validPlanSettings(plan.settings) || !Array.isArray(plan.tasks) ||
      !Array.isArray(plan.omitted) || !plan.omitted.every(hasText) ||
      !Array.isArray(plan.warnings) || !plan.warnings.every(hasText) ||
      !Array.isArray(plan.history)) return false;
  const validTask = t => isObject(t) && [t.subject, t.title, t.unit, t.reason, t.subjectId, t.id].every(hasText) &&
    ["topic", "question"].includes(t.kind) && planLimit(t.minutes, 1440) &&
    typeof t.done === "boolean" && typeof t.pinned === "boolean" && isValidDate(t.date) &&
    (!t.done || !!t.date) && preparationStatuses.includes(t.initial);
  if (!plan.history.every(t => validTask(t) && t.done)) return false;
  const totals = new Map();
  const ids = new Set();
  for (const t of plan.tasks) {
    if (!validTask(t)) return false;
    // A reopened source can have completed sessions but only one unfinished step.
    if (!t.done || !plan.settings.strategy) {
      if (ids.has(t.id)) return false;
      ids.add(t.id);
    }
    if (!t.date) continue;
    if (t.date < plan.start || Date.parse(t.date) >= Date.parse(plan.start) + plan.settings.days * millisecondsPerDay) return false;
    const used = (totals.get(t.date) || 0) + t.minutes;
    if (used > plan.settings.minutes) return false;
    totals.set(t.date, used);
  }
  return true;
}

// Resolve fresh records each time. A task saves labels for history, never copies notes or answers.
function studySources(data, settings) {
  const sources = new Map(), units = new Map(), warnings = [], deadlines = new Map();
  const exam = exams.find(e => e.key === settings.examKey);
  for (const choice of settings.choices) {
    const subject = data.subjects.find(s => s.id === choice.id);
    if (!subject) continue;
    const date = studyDeadline(data, settings, subject, choice);
    if (settings.strategy && !subject.exams[exam.key].paperDate && !choice.assumed)
      warnings.push(subject.name + (date ? " uses the exam start date until a paper date is saved." :
        " has no date. Using the available study window."));
    deadlines.set(subject.id, date);
    const scope = getExamUnits(subject, exam);
    const pattern = choice.pattern;
    const weights = pattern?.weights || [];
    const average = weights.length ? weights.reduce((n, w) => n + w.marks, 0) / weights.length : 1;
    for (const unit of scope) {
      const weight = (weights.find(w => w.id === unit.id)?.marks || average) / average;
      units.set(unit.id, { label: subject.name + " · " + unit.name, weight });
    }
    const seen = new Set();
    const examDate = data.exams[exam.key];
    const startTime = subject.exams[exam.key].startTime || (date === examDate.startDate && examDate.startTime);
    const base = { subjectId: subject.id, subject: subject.name, date, startTime };
    const groups = buildQuestionBank(data, subject, exam.key).groups;
    for (const group of groups) {
      if (!group.scope || !scope.length) continue;
      const linked = scope.filter(u => group.units.has(u.id));
      for (const entry of group.entries) for (const link of entry.links) seen.add(link.topic.id);
      const q = group.entries[0].question;
      const marks = Math.max(...group.entries.map(e => e.question.marks || 0));
      const mcq = group.entries[0].kind === "mcq";
      // A matching format gets a bonus scaled by its share of attemptable marks.
      let target = 0;
      if (pattern && mcq && marks === pattern.shortMarks) target = pattern.short * marks / pattern.marks;
      if (pattern && !mcq && marks === pattern.longMarks) target = pattern.attempt * marks / pattern.marks;
      const source = { ...base, group, kind: "question", id: q.id,
        title: [q.text, ...(q.tasks || []), ...(q.options || [])].join(" · "),
        unitId: linked[0]?.id, unit: linked.map(u => u.name).join(", ") || "Unit unconfirmed",
        status: group.preparation.status, marks, mcq, target };
      for (const id of group.ids) sources.set(id, source);
    }
    for (const unit of scope) {
      for (const topic of unit.topics) {
        sources.set(topic.id, { ...base, topic, id: topic.id, title: topic.name, kind: "topic",
          unitId: unit.id, unit: unit.name, observed: seen.has(topic.id),
          status: topic.complete ? "Prepared" : "Not Started" });
      }
    }
    if (!scope.length) warnings.push(subject.name + " has no included units.");
    if (date && date < planDate()) warnings.push(subject.name + " has a past exam date.");
  }
  const order = settings.strategy && connectStudySteps(sources, settings, warnings, data);
  return { sources, units, warnings, deadlines, order };
}

function studyEstimate(source, settings) {
  const last = settings.mode === "last";
  const custom = source.group?.preparation.minutes;
  if (custom) return custom;
  const base = source.topic ? 15 : source.mcq ? 5 : source.marks >= 8 ? 25 : 15;
  const scale = { quick: 0.6, standard: 1, deep: 1.5 }[settings.depth];
  return Math.max(5, Math.round(base * scale * (last ? 0.6 : 1)));
}

function studyPriority(source, day, last) {
  const days = source.date ? (Date.parse(source.date) - Date.parse(day)) / millisecondsPerDay : Infinity;
  const urgency = 90 / (1 + Math.max(0, days));
  if (source.topic) return urgency + (source.observed ? 24 : 36);
  return urgency + Math.min(5, source.group.appearances) * 12 + Math.min(20, source.marks) * 2 +
    (source.target ? 10 + 10 * source.target : 0) + ({ "Needs Revision": last ? 65 : 45, "In Progress": 28,
      "Not Started": 22, Prepared: -20 })[source.status];
}

function studyReason(s) {
  if (s.strategy) return roadmapReason(s);
  const reasons = s.topic ? [s.observed ? "Incomplete topic" : "Syllabus gap · no linked PYQ"] :
    [s.status === "Prepared" ? "Quick recall" : s.status, quantity(s.group.appearances, "paper"),
      s.marks && quantity(s.marks, "mark"), s.target && "Fits pattern"];
  if (s.date) reasons.push("Exam " + s.date);
  return reasons.filter(Boolean).join(" · ");
}

function studyTask(s, date, minutes) {
  return { id: s.id, kind: s.kind, title: s.title, subjectId: s.subjectId, subject: s.subject,
    unit: s.unit, initial: s.status, reason: studyReason(s), date, minutes, pinned: false, done: false };
}

function studyFinished(task, source) {
  return task.done || (!!task.date && task.initial !== "Prepared" && source?.status === "Prepared");
}

function completeStudyTask(data, task, source) {
  if (!task.date || task.date > planDate() || !source || task.done || source.subjectId !== task.subjectId ||
      (source.date && task.date > source.date)) return false;
  if (source.requires?.length) return false;
  if (source.topic) source.topic.complete = true;
  else storePreparation(data, { ...source.group.preparation, status: "Prepared" });
  task.done = true;
  return true;
}

function currentStudySource(sources, task) {
  const s = sources.get(task.id);
  return s?.subjectId === task.subjectId && s.kind === task.kind ? s : null;
}

function dayMinutes(tasks, date) {
  return tasks.reduce((sum, t) => sum + (t.date === date ? t.minutes : 0), 0);
}

// Reserve edited tasks before filling free time. Unplaced edits remain visible off the clock.
function makeStudyPlan(data, settings, previous = null) {
  if (!validPlanSettings(settings)) throw Error("Check your time, subjects and exam pattern.");
  const strategy = settings.strategy;
  if (strategy) settings = { ...settings, days: studyWindow(data, settings) };
  const { sources, units, warnings, order } = studySources(data, settings);
  const dates = Array.from({ length: settings.days }, (_, i) => planDate(i));
  const tasks = [], history = [...(previous?.history || [])], omitted = [...(previous?.omitted || [])];
  const remaining = new Set(sources.values());
  for (const id of omitted) remaining.delete(sources.get(id));
  const spent = new Map();
  const used = new Map();
  function allocate(task, s) {
    tasks.push(task);
    if (task.date) used.set(task.date, (used.get(task.date) || 0) + task.minutes);
    remaining.delete(s);
    if (task.date && s?.unitId) spent.set(s.unitId, (spent.get(s.unitId) || 0) + task.minutes);
  }
  for (const task of previous?.tasks || []) {
    const s = currentStudySource(sources, task);
    if (studyFinished(task, s)) {
      if (strategy && !task.done && task.date > dates[0]) {
        // A future step prepared elsewhere frees its slot. It wasn't a study session.
        remaining.delete(s);
      } else if (task.date < dates[0] || task.date > dates.at(-1)) history.push({ ...task, done: true });
      else {
        const reopened = strategy && task.done && s && s.status !== "Prepared";
        allocate({ ...task, done: true }, reopened ? null : s);
      }
    }
  }
  if ([...used.values()].some(total => total > settings.minutes))
    throw Error("Allow at least the time already completed on each day.");
  const completed = new Map(used);
  const fits = (day, s, minutes) => dates.includes(day) && s && (!s.date || day <= s.date) &&
    (used.get(day) || 0) + minutes <= settings.minutes &&
    (day !== s.date || (used.get(day) || 0) - (completed.get(day) || 0) + minutes <= minutesToPaper(day, s.startTime));
  const waiting = [];
  const edits = new Map();
  for (const task of previous?.tasks || []) {
    const s = currentStudySource(sources, task);
    if (!task.pinned || studyFinished(task, s)) continue;
    if (s?.status === "Prepared" && (!s.group || settings.strategy !== "revise")) continue;
    if (strategy && s && !remaining.has(s)) {
      allocate({ ...task, date: null }, null);
      continue;
    }
    if (strategy && s) {
      edits.set(s, task);
      continue;
    }
    if (fits(task.date, s, task.minutes)) allocate({ ...task }, s);
    else waiting.push(task);
  }
  for (const task of waiting) {
    const s = currentStudySource(sources, task);
    const date = dates.find(day => fits(day, s, task.minutes)) || null;
    allocate({ ...task, date }, s);
  }
  const last = strategy ? strategy === "revise" : settings.mode === "last";
  const candidates = [...remaining].filter(s => s.status !== "Prepared" || (last && s.group) || edits.has(s));
  const estimates = new Map(candidates.map(s => [s, edits.get(s)?.minutes ?? studyEstimate(s, settings)]));
  const balance = settings.cover || settings.choices.some(c => c.pattern);
  const pool = new Set(candidates);
  const scheduled = new Set();
  const ready = s => !strategy || s.requires.every(prior => scheduled.has(prior));
  const manualOrder = new Map([...edits.keys()].map((s, index) => [s, index]));
  for (const day of dates) {
    if (!pool.size) break;
    let free = settings.minutes - (used.get(day) || 0);
    if (!free) continue;
    const ranked = [...pool].filter(s => {
      const requested = edits.get(s)?.date;
      return estimates.get(s) <= free && (!s.date || s.date >= day) &&
        (!requested || requested <= day || requested > dates.at(-1) || (s.date && requested > s.date));
    });
    const scores = strategy ? roadmapScores(order, day, strategy) :
      new Map(ranked.map(s => [s, studyPriority(s, day, last)]));
    ranked.sort((a, b) => (manualOrder.get(a) ?? Infinity) - (manualOrder.get(b) ?? Infinity) ||
      (scores.get(b) || 0) - (scores.get(a) || 0));
    const cutoffs = new Map(ranked.map(s => [s, day === s.date ? minutesToPaper(day, s.startTime) : Infinity]));
    const withinTime = s => estimates.get(s) <= free &&
      settings.minutes - free - (completed.get(day) || 0) + estimates.get(s) <= cutoffs.get(s);
    // Keep the best fitting option for each unit. Balance minutes relative to confirmed marks.
    while (free > 0) {
      const options = new Map();
      for (const s of ranked) {
        if (!pool.has(s) || !ready(s) || !withinTime(s) || options.has(s.unitId)) continue;
        options.set(s.unitId, s);
        if (!balance) break;
      }
      if (!options.size) break;
      const load = s => edits.has(s) ? -1 : s.unitId ? (spent.get(s.unitId) || 0) / units.get(s.unitId).weight : Infinity;
      let next = [...options.values()].sort((a, b) => load(a) - load(b))[0];
      // On the final day, reserve the cheapest viable task in each untouched unit.
      if (balance && day === dates.at(-1) && load(next) === 0) {
        const cheapest = new Map();
        for (const s of ranked) {
          if (!pool.has(s) || !ready(s) || load(s) !== 0 || !withinTime(s)) continue;
          const old = cheapest.get(s.unitId);
          if (!old || estimates.get(s) < estimates.get(old)) cheapest.set(s.unitId, s);
        }
        const reserve = [...cheapest.values()].reduce((n, s) =>
          n + (s.unitId === next.unitId ? 0 : estimates.get(s)), 0);
        if (estimates.get(next) + reserve > free) next = cheapest.get(next.unitId);
      }
      const minutes = estimates.get(next);
      const task = studyTask(next, day, minutes);
      task.pinned = edits.has(next);
      allocate(task, next);
      scheduled.add(next);
      free -= minutes;
      pool.delete(next);
    }
  }
  for (const [s, task] of edits) {
    if (pool.has(s)) allocate({ ...task, date: null }, s);
  }
  if (pool.size) warnings.push((strategy ? "Time or prerequisites prevent scheduling " : "Insufficient time before deadlines for ") + quantity(pool.size, "more task") + ".");
  if (tasks.some(t => !t.date)) warnings.push("Some edits could not fit. Check unscheduled tasks.");
  if (balance) {
    const gaps = [...units].filter(([id]) => !spent.has(id)).map(([, u]) => u.label);
    if (gaps.length) warnings.push("No time or eligible work for " + gaps.join(", ") + ".");
  }
  return { start: dates[0], settings, tasks, history, omitted, warnings };
}

function editStudyTask(plan, task, minutes, date, source) {
  if (!plan.tasks.includes(task) || task.done || !planLimit(minutes, plan.settings.minutes)) return false;
  if (date && (!source || !isValidDate(date) || date < planDate() ||
      Date.parse(date) >= Date.parse(plan.start) + plan.settings.days * millisecondsPerDay || (source.date && date > source.date) ||
      (date === source.date && minutes > minutesToPaper(date, source.startTime)) ||
      dayMinutes(plan.tasks.filter(t => t !== task), date) + minutes > plan.settings.minutes)) return false;
  if (!date && source?.unlocks) {
    // A dependent step cannot keep a calendar slot if its foundation is set aside.
    const blocked = new Set(source.unlocks);
    const ids = new Set();
    for (const child of blocked) {
      for (const id of child.group?.ids || [child.id]) ids.add(id);
      for (const later of child.unlocks) blocked.add(later);
    }
    for (const other of plan.tasks) {
      if (!other.done && ids.has(other.id)) other.date = null;
    }
  }
  Object.assign(task, { date, minutes, pinned: true });
  return true;
}

function reorderStudyTask(plan, task, direction) {
  const day = plan.tasks.filter(t => t.date === task.date);
  const other = day[day.indexOf(task) + direction];
  if (!other || task.done || other.done) return false;
  const a = plan.tasks.indexOf(task), b = plan.tasks.indexOf(other);
  plan.tasks[a] = other;
  plan.tasks[b] = task;
  // Keep the chosen order relative to untouched neighbours on recalculation.
  for (const item of day) if (!item.done) item.pinned = true;
  return true;
}

function studyClockExpired(data, plan) {
  if (!plan?.settings.strategy) return false;
  if (plan.start !== planDate()) return true;
  const exam = data.exams[plan.settings.examKey];
  let minutes = 0;
  for (const task of plan.tasks) {
    if (task.date !== plan.start || task.done) continue;
    minutes += task.minutes;
    const subject = data.subjects.find(s => s.id === task.subjectId);
    const choice = plan.settings.choices.find(c => c.id === task.subjectId);
    if (!subject || !choice || studyDeadline(data, plan.settings, subject, choice) !== task.date) continue;
    const time = subject.exams[plan.settings.examKey].startTime || (task.date === exam.startDate && exam.startTime);
    if (minutes > minutesToPaper(task.date, time)) return true;
  }
  return false;
}
