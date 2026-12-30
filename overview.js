"use strict";

function routeLink(text, id, style = "text-link") {
  const link = element("a", text, style);
  link.href = "#" + id;
  return link;
}

function examSchedule() {
  const entries = getUpcoming(workspace);
  const plan = workspace.studyPlan;
  if (plan) {
    for (const choice of plan.settings.choices) {
      const subject = workspace.subjects.find(s => s.id === choice.id);
      if (subject && !subject.exams[plan.settings.examKey].paperDate && choice.assumed && daysUntil(choice.assumed) >= 0)
        entries.push({ name: subject.name + " · Assumed", date: choice.assumed });
    }
  }
  // Prefer an actual subject paper over a general start marker on the same day.
  return entries.filter(e => !e.name.endsWith(" starts") || !entries.some(other =>
    other.date === e.date && other.name.endsWith(" · " + e.name.split(" ")[0])))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function renderExamFocus() {
  const entries = examSchedule();
  const next = entries[0];
  const contours = document.getElementById("contours");
  if (!contours.childElementCount) {
    for (let i = 0; i < 24; i++) {
      const line = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
      for (const [key, value] of Object.entries({ cx: 284, cy: 206, rx: 52 + i * 4.4, ry: 105 + i * 3.5,
        transform: "rotate(" + (i * 2 + 8) + " 284 206)" })) line.setAttribute(key, value);
      contours.append(line);
    }
  }
  const hero = document.getElementById("exam-focus");
  hero.replaceChildren(element("p", "Next examination", "eyebrow"));
  if (next) {
    const time = element("time");
    fillTime(time, next.date, next.time);
    hero.append(element("h2", getCountdown(next.date)), element("strong", next.name), time);
  } else {
    hero.append(element("h2", "No date set"), routeLink("Add an exam date →", "settings"));
  }
  const schedule = document.getElementById("upcoming");
  const list = element("ol", "", "surface agenda");
  function add(entry) {
    const row = element("li");
    const stamp = element("time");
    stamp.dateTime = entry.date;
    const date = new Date(entry.date);
    stamp.append(element("strong", date.getUTCDate()), element("span",
      date.toLocaleString("en-GB", { month: "short", timeZone: "UTC" })));
    row.append(stamp, element("span", entry.name), element("small", entry.time || getCountdown(entry.date)));
    list.append(row);
  }
  entries.slice(0, 3).forEach(add);
  schedule.replaceChildren(entries.length ? list : emptyState("Add dates in Settings or open an exam to set individual papers."));
  if (entries.length > 3) {
    const more = action("Show all " + entries.length + " dates", () => {
      entries.slice(3).forEach(add);
      more.remove();
    }, "link-button");
    schedule.append(more);
  }
}

function renderNextSession() {
  const root = document.getElementById("today-study");
  const plan = workspace.studyPlan;
  root.replaceChildren();
  if (!plan) {
    root.append(element("p", "Choose your available time and build a roadmap from your syllabus and past papers."),
      routeLink("Create a study plan", "study", "button primary"));
    return;
  }
  const { sources } = studySources(workspace, plan.settings);
  const day = studySessions(plan, sources).days.find(d => d.date === planDate());
  const session = day?.sessions.find(s => s.done < s.items.length);
  if (!day) {
    root.append(element("p", "No study sessions today."), routeLink("Review your schedule →", "study"));
    return;
  }
  const left = day.sessions.flatMap(s => s.items).reduce((sum, i) => sum + (i.done ? 0 : i.task.minutes), 0);
  const bar = element("progress");
  bar.max = day.count;
  bar.value = day.done;
  bar.setAttribute("aria-label", "Today's completed tasks");
  const line = element("div", "", "section-heading");
  line.append(element("span", day.done + " of " + day.count + " tasks complete"),
    element("span", left + " min left · " + plan.settings.minutes + " min budget"));
  root.append(line, bar);
  if (session) {
    const item = session.items.find(i => !i.done);
    const link = routeLink("Continue studying →", "study", "text-link");
    link.addEventListener("click", () => window.addEventListener("hashchange", () => {
      const row = [...document.querySelectorAll(".study-task")].find(r => r.dataset.task === item.task.id && !r.classList.contains("study-completed"));
      if (row) {
        row.closest(".study-card").open = row.closest(".study-session").open = true;
        row.closest(".study-session").querySelector("summary").focus();
      }
    }, { once: true }));
    root.append(element("p", session.phase + "  /  " + session.subject, "eyebrow"),
      element("strong", item.source?.title || item.task.title), link);
  } else root.append(element("strong", "Today's sessions are complete."));
}

function renderOverview() {
  document.getElementById("dashboard-title").textContent = workspace.student.name ?
    "Welcome, " + workspace.student.name : "Semester overview";
  document.getElementById("dashboard-session").textContent = workspace.student.academicSession;
  renderExamFocus();
  renderNextSession();
  const readiness = document.getElementById("readiness");
  readiness.replaceChildren();
  function metric(label, id, complete, total) {
    const row = routeLink("", id, "metric-row");
    const bar = element("progress");
    bar.value = complete;
    bar.max = total || 1;
    bar.setAttribute("aria-label", label);
    row.append(element("span", label), bar, element("small", total ? complete + " / " + total : "No data"),
      element("strong", total ? Math.round(complete / total * 100) + "%" : "—"));
    readiness.append(row);
  }
  const theory = workspace.subjects.filter(s => s.type === "theory");
  const progress = getProgress(theory.flatMap(s => s.units));
  metric("Theory syllabus", "subjects", progress.completed, progress.total);
  const groups = [];
  let unresolved = 0, reviewPaper;
  for (const exam of exams) {
    const p = getProgress(theory.flatMap(s => getExamUnits(s, exam)));
    metric(exam.name, exam.id, p.completed, p.total);
    for (const s of workspace.subjects) {
      const ids = (workspace.papers || []).filter(p => p.examKey === exam.key && p.subjectId === s.id);
      if (!ids.length) continue;
      groups.push(...buildQuestionBank(workspace, s, exam.key).groups);
      const { uncertain, unmatched } = analysisFor(s, exam.key).matchCounts;
      unresolved += uncertain + unmatched;
      if (!reviewPaper && uncertain + unmatched) reviewPaper = ids[0];
    }
  }
  const totals = preparationTotals(groups);
  metric("Must-Do Questions", "must-do", totals.prepared, totals.total);
  const attention = document.getElementById("attention");
  attention.replaceChildren();
  if (totals.revision) {
    const link = routeLink(quantity(totals.revision, "question") + " to revise →", "must-do");
    link.onclick = () => window.addEventListener("hashchange", () => {
      const first = groups.find(g => g.preparation.status === "Needs Revision").entries[0].paper;
      bankSubject.value = first.subjectId;
      bankExam.value = first.examKey;
      renderBank(true);
      document.getElementById("bank-status").value = "Needs Revision";
      bankToggle.setAttribute("aria-expanded", "true");
      renderBank();
    }, { once: true });
    attention.append(link);
  }
  if (reviewPaper) {
    const link = routeLink(quantity(unresolved, "question") + " to match →", "papers");
    link.onclick = () => window.addEventListener("hashchange", () => {
      paperSubject.value = reviewPaper.subjectId;
      paperExam.value = reviewPaper.examKey;
      renderPaperView();
      const review = document.querySelector('[data-paper-section="verification"]');
      review.open = true;
      review.querySelector("summary").focus();
      review.scrollIntoView({ block: "center" });
    }, { once: true });
    attention.append(link);
  }
  if (!progress.total) attention.append(routeLink("Add your syllabus →", "subjects"));
  else if (!groups.length) attention.append(routeLink("Import a paper to find practice questions →", "papers"));
}
