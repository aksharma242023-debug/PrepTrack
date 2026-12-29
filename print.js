"use strict";

// Build a separate, text-only print document from the current workspace selection.
function printPreview(title, entries, bank = false) {
  const dialog = document.getElementById("print-dialog");
  const options = document.getElementById("print-options");
  const output = document.getElementById("print-output");
  options.replaceChildren(element("h3", title));
  const notes = bank && studyCheck(options, "Include personal notes and answer outlines", false);
  const all = studyCheck(options, "Select all", true);
  const list = element("div", "", "print-list");
  const checks = entries.map(entry => studyCheck(list, entry.label, true));
  options.append(list);
  const print = document.getElementById("print-now");
  function update() {
    const count = checks.filter(c => c.checked).length;
    all.checked = count === checks.length;
    all.indeterminate = count > 0 && count < checks.length;
    print.disabled = !count;
    print.textContent = "Print selection (" + count + ")";
  }
  all.onchange = () => {
    for (const input of checks) input.checked = all.checked;
    update();
  };
  list.onchange = update;
  update();
  document.getElementById("print-cancel").onclick = () => dialog.close();
  print.onclick = () => {
    output.replaceChildren(element("p", "PrepTrack  /  " + workspace.student.programme + "  ·  Semester " +
      workspace.student.semester), element("h1", title));
    let index = 0;
    entries.forEach((entry, i) => {
      if (!checks[i].checked) return;
      const section = element("section");
      section.append(element("h2", ++index + ". " + entry.label));
      for (const line of entry.lines) section.append(element("p", line));
      if (notes?.checked && entry.notes) section.append(element("p", entry.notes));
      output.append(section);
    });
    dialog.close();
    document.body.classList.add("printing");
    window.print();
  };
  dialog.showModal();
}

window.addEventListener("afterprint", () => {
  document.body.classList.remove("printing");
  document.getElementById("print-output").replaceChildren();
});

function printQuestions(subject, key, groups, mode) {
  const selection = [...groups];
  const unitIndex = g => subject.units.findIndex(u => g.units.has(u.id));
  if (mode === "unit") selection.sort((a, b) => (unitIndex(a) < 0 ? Infinity : unitIndex(a)) -
    (unitIndex(b) < 0 ? Infinity : unitIndex(b)));
  printPreview(subject.name + " · " + examLabel(key) + " Must-Do Questions", selection.map(group => {
    const q = group.entries[0].question;
    const units = subject.units.filter(u => group.units.has(u.id)).map(u => u.name).join(", ");
    const years = [...new Set(group.entries.map(e => e.paper.year))];
    const marks = [...new Set(group.entries.map(e => e.question.marks ?? "?"))];
    const prep = group.preparation;
    return { label: q.text, lines: [...(q.tasks || []), ...(q.options || []),
      [units || "Unit unconfirmed", marks.join("/") + " marks", quantity(group.appearances, "paper"),
        years.join(", "), prep.status].join(" · ")],
      notes: [prep.notes && "Notes — " + prep.notes, prep.outline && "Outline — " + prep.outline].filter(Boolean).join("\n") };
  }), true);
}

function printRoadmap(plan, sources) {
  const entries = studySessions(plan, sources).days.flatMap(day => day.sessions.map(session => ({
    label: day.date + " · " + session.title,
    lines: [session.subject + " · " + session.unit + " · " + session.minutes + " min", session.objective,
      ...session.items.map(({ task, done, source }) =>
        (done ? "[x] " : "[  ] ") + (source?.title || task.title) + " · " + task.minutes + " min")],
  })));
  printPreview(examLabel(plan.settings.examKey) + " study roadmap", entries);
}
