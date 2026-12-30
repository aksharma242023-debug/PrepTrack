"use strict";

const paperBoardLimit = 5;
// These controls belong to the current view, not to the saved workspace.
let paperBoardState = null;

function boardKnownMarks(result) {
  return result.entries.reduce((total, { question }) => total + (question.marks ?? 0), 0);
}

function rankObservedTopics(results) {
  return results.filter((result) => result.appearances > 0)
    .map((result) => ({ result, knownMarks: boardKnownMarks(result) }))
    .sort((a, b) => b.result.appearances - a.result.appearances ||
      b.result.entries.length - a.result.entries.length || b.knownMarks - a.knownMarks ||
      a.result.topic.name.localeCompare(b.result.topic.name))
    .map(({ result }, index) => ({ ...result, rank: index + 1 }));
}

function paperOverview(stats) {
  const list = element("dl", "", "surface paper-overview");
  const attention = stats.matchCounts.uncertain + stats.matchCounts.unmatched;
  for (const [label, value, className] of [
    ["Papers analysed", stats.paperCount, ""],
    ["Questions extracted", stats.questionCount, ""],
    ["Automatically matched", stats.matchCounts.automatic, "metric-auto"],
    ["Manually confirmed", stats.matchCounts.manual, "metric-manual"],
    ["Questions requiring review", attention, attention ? "metric-review" : ""],
  ]) {
    const cell = element("div", "", className);
    cell.append(element("dt", label), element("dd", String(value)));
    list.append(cell);
  }
  return list;
}

function paperCoverageChart(observed, total) {
  const chart = element("section", "", "surface paper-chart paper-coverage");
  chart.append(element("h3", "Historical Topic Coverage"));
  const percentage = total ? (observed / total) * 100 : 0;
  const graphic = element("div", "", "paper-doughnut");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 80 80");
  svg.setAttribute("aria-hidden", "true");
  for (const [className, dash] of [
    ["paper-doughnut-track", null],
    ["paper-doughnut-fill", `${percentage} ${100 - percentage}`],
  ]) {
    // A normalised perimeter lets the stroke length use the percentage directly.
    if (dash !== null && !percentage) continue;
    const circle = document.createElementNS(svg.namespaceURI, "circle");
    for (const [key, value] of Object.entries({ class: className, cx: 40, cy: 40, r: 33, pathLength: 100 })) {
      circle.setAttribute(key, value);
    }
    if (dash !== null) circle.setAttribute("stroke-dasharray", dash);
    svg.append(circle);
  }
  const percent = element("strong", total ? `${Math.round(percentage)}%` : "—");
  percent.title = total ? `${observed} of ${total} syllabus topics observed` : "No syllabus topics yet";
  graphic.append(svg, percent);
  const caption = element("div", "", "paper-coverage-legend");
  if (total) {
    caption.append(element("p", `${observed} observed`, "coverage-observed"),
      element("p", `${total - observed} not yet observed`, "coverage-unobserved"));
  } else caption.append(element("p", "No syllabus topics yet"));
  const body = element("div", "", "paper-coverage-body");
  body.append(graphic, caption);
  chart.append(body);
  return chart;
}

function paperUnitChart(stats, namesOpen) {
  const chart = element("section", "", "surface paper-chart paper-unit-chart");
  chart.append(element("h3", "Questions by unit"));
  if (!stats.units.size) {
    chart.append(element("p", "No syllabus units yet.", "field-hint"));
    return chart;
  }
  // The analysis map preserves the saved syllabus order, including unnumbered units.
  const data = [...stats.units.values()];
  const maximum = Math.max(1, ...data.map((item) => item.count));
  const bars = element("ul", "", "paper-bars");
  bars.setAttribute("aria-label", "Linked questions by unit");
  if (data.length > 5) bars.tabIndex = 0;
  const fullNames = element("ol", "", "paper-unit-names");
  for (const [index, { unit, count, marks, knownCount }] of data.entries()) {
    const shortName = `Unit ${index + 1}`;
    const confirmed = stats.confirmed.units.get(unit.id).count;
    const row = element("li", "", "paper-bar-row");
    const label = element("span", shortName, "paper-bar-label");
    label.title = unit.name;
    const track = element("span", "", "paper-bar-track");
    track.setAttribute("aria-hidden", "true");
    const manual = element("span", "", "paper-bar-confirmed");
    manual.style.width = `${100 * confirmed / maximum}%`;
    const automatic = element("span", "", "paper-bar-automatic");
    automatic.style.width = `${100 * (count - confirmed) / maximum}%`;
    track.append(manual, automatic);
    const number = element("span", String(count), "paper-bar-number");
    number.setAttribute("aria-hidden", "true");
    row.append(element("span", `${unit.name}: ${quantity(count, "linked question")}, ${confirmed} confirmed`, "visually-hidden"));
    label.setAttribute("aria-hidden", "true");
    row.append(label, track, number);
    bars.append(row);
    const item = element("li");
    item.append(element("strong", `${shortName} · ${unit.name}`), element("span",
      `${quantity(count, "question")} · ${knownCount ? `${marks} known offered marks` : "No known offered marks"}`));
    fullNames.append(item);
  }
  const footer = element("div", "", "paper-unit-chart-footer");
  const legend = element("p", "", "paper-chart-legend");
  legend.append(element("span", "Confirmed", "coverage-observed"), element("span", "Automatic only", "coverage-automatic"));
  const names = element("details", "", "paper-unit-chart-details");
  names.dataset.paperSection = "unit-names";
  names.open = namesOpen;
  names.append(element("summary", "Unit names and counts"), fullNames);
  footer.append(legend, names);
  chart.append(bars, footer);
  return chart;
}

function boardCell(content, className = "") {
  const cell = element("td", "", className);
  if (typeof content === "string") cell.textContent = content;
  else cell.append(content);
  return cell;
}

function boardCounter(prefix, value, unit) {
  const counter = element("span", "", "paper-board-counter");
  const mark = element("span", String(value));
  counter.title = quantity(value, unit);
  mark.setAttribute("aria-hidden", "true");
  counter.append(mark, element("span", quantity(value, unit), "visually-hidden"));
  return counter;
}

function boardTopicButton(result, subject, examKey) {
  const button = action(result.topic.name, () => openTopicPaperDetail(subject, examKey, result.topic.id), "paper-board-topic");
  button.title = result.topic.name;
  return button;
}

function observedBoardRow(result, subject, examKey) {
  const row = element("tr");
  const years = [...new Set(result.entries.map(({ paper }) => paper.year))].sort((a, b) => b.localeCompare(a));
  const year = boardCell(years.length > 2 ? `${years[0]} +${years.length - 1}` : years.join(", "), "paper-board-year");
  year.title = years.join(", ");
  if (years.length > 2) year.setAttribute("aria-label", year.title);
  row.append(boardCell(boardTopicButton(result, subject, examKey)), year,
    boardCell(boardCounter("×", result.entries.length, "question"), "paper-board-number"),
    boardCell(boardCounter("↑", result.appearances, "paper"), "paper-board-number"));
  return row;
}

function rankedBoardRow(result, subject, examKey) {
  const row = element("tr", "", result.rank <= 3 ? "paper-leading-rank" : "");
  row.append(boardCell(String(result.rank), "paper-board-rank"),
    boardCell(boardTopicButton(result, subject, examKey)),
    boardCell(boardCounter("×", result.entries.length, "question"), "paper-board-number"),
    boardCell(boardCounter("↑", result.appearances, "paper"), "paper-board-number"));
  return row;
}

function boardRows(records, makeRow, groupByUnit) {
  if (!groupByUnit) {
    const body = element("tbody");
    body.append(...records.map(makeRow));
    return [body];
  }
  const groups = new Map();
  for (const record of records) {
    const unit = record.unit;
    if (!groups.has(unit.id)) {
      const body = element("tbody");
      const heading = element("tr", "", "paper-unit-group");
      const label = element("th", unit.name);
      label.scope = "rowgroup";
      heading.append(label);
      body.append(heading);
      groups.set(unit.id, body);
    }
    groups.get(unit.id).append(makeRow(record));
  }
  return [...groups.values()];
}

function makeBoardPanel({ id, title, hint, columns, makeRow, groupByUnit = false }, state) {
  const panel = element("section", "", `surface paper-board-panel paper-board-${id}`);
  const heading = element("h3", groupByUnit ? "" : title, "paper-board-title");
  heading.id = `paper-board-${id}-title`;
  panel.setAttribute("aria-labelledby", heading.id);
  const wrapper = element("div", "", "paper-board-panel-body");
  wrapper.id = `paper-board-${id}-body`;
  if (groupByUnit) {
    const disclosure = action(title, () => {
      state.unobservedOpen = !state.unobservedOpen;
      showUnobserved();
    }, "paper-board-disclosure");
    disclosure.setAttribute("aria-controls", wrapper.id);
    function showUnobserved() {
      disclosure.setAttribute("aria-expanded", String(state.unobservedOpen));
      wrapper.hidden = !state.unobservedOpen;
      panel.classList.toggle("is-collapsed", !state.unobservedOpen);
    }
    showUnobserved();
    heading.append(disclosure);
  }
  panel.append(heading);

  const table = element("table", "", "paper-board-table");
  const caption = element("caption", title, "visually-hidden");
  const head = element("thead");
  const headerRow = element("tr");
  for (const [text, className = ""] of columns) {
    const header = element("th", text, className);
    header.scope = "col";
    headerRow.append(header);
  }
  head.append(headerRow);
  const viewport = element("div", "", "paper-board-scroll");
  viewport.id = `paper-board-${id}-scroll`;
  viewport.setAttribute("aria-labelledby", heading.id);
  viewport.addEventListener("scroll", () => { state.scroll.set(id, viewport.scrollTop); });
  viewport.append(table);
  const empty = element("p", "", "paper-board-empty");
  const footer = element("div", "", "paper-board-footer");
  const count = element("span", "", "field-hint");
  const more = action("View all", () => {
    if (state.expanded.has(id)) state.expanded.delete(id);
    else state.expanded.add(id);
    update(currentRows, currentEmpty, true);
  }, "paper-board-more");
  more.setAttribute("aria-controls", viewport.id);
  footer.append(count, more);
  wrapper.append(element("p", hint, "paper-board-hint"), viewport, empty, footer);
  panel.append(wrapper);

  let currentRows = [];
  let currentEmpty = "";
  function update(records, emptyMessage, keepScroll) {
    currentRows = records;
    currentEmpty = emptyMessage;
    const expandable = records.length > paperBoardLimit;
    const expanded = expandable && state.expanded.has(id);
    const visible = expanded ? records : records.slice(0, paperBoardLimit);
    const previousScroll = keepScroll ? state.scroll.get(id) || 0 : 0;
    viewport.classList.toggle("is-pageable", expandable);
    if (visible.length >= paperBoardLimit) viewport.tabIndex = 0;
    else viewport.removeAttribute("tabindex");
    table.replaceChildren(caption, head, ...boardRows(visible, makeRow, groupByUnit));
    viewport.hidden = !records.length;
    empty.hidden = !!records.length;
    empty.textContent = emptyMessage;
    footer.hidden = !records.length;
    count.textContent = visible.length === records.length ? quantity(records.length, "topic") :
      `${visible.length} of ${records.length} topics`;
    more.hidden = !expandable;
    more.textContent = expanded ? "Show less" : "View All";
    more.setAttribute("aria-label", `${more.textContent} · ${title}`);
    more.setAttribute("aria-expanded", String(expanded));
    state.scroll.set(id, previousScroll);
    if (viewport.isConnected) viewport.scrollTop = previousScroll;
    else if (previousScroll) requestAnimationFrame(() => { viewport.scrollTop = previousScroll; });
  }
  return { panel, update };
}

function buildPaperDashboard(stats, subject, examKey, openSections) {
  const scope = `${subject.id}:${examKey}`;
  if (paperBoardState?.scope !== scope) {
    paperBoardState = { scope, query: "", unit: "", expanded: new Set(), scroll: new Map(), unobservedOpen: true };
  }
  const state = paperBoardState;
  if (state.unit && !stats.units.has(state.unit)) state.unit = "";

  const root = element("section", "", "paper-dashboard");
  root.setAttribute("aria-labelledby", "paper-dashboard-title");
  const heading = element("div", "", "paper-dashboard-heading");
  const title = element("h2", "Analysis Board");
  title.id = "paper-dashboard-title";
  const sample = element("p", stats.paperCount === 0
    ? "Add a paper to start measuring coverage."
    : stats.paperCount < 3 ? "Small sample · frequency is not a prediction." : "Historical frequency, not a prediction.", "paper-sample");
  heading.append(title, sample);
  root.append(heading, paperOverview(stats));

  const results = [...stats.topics.values()];
  const ranked = rankObservedTopics(results);
  const observed = [...ranked].sort((a, b) => a.topic.name.localeCompare(b.topic.name));
  const notObserved = results.filter((result) => !result.appearances);
  const charts = element("div", "", "paper-charts");
  charts.append(paperCoverageChart(observed.length, results.length), paperUnitChart(stats, openSections.has("unit-names")));
  root.append(charts);

  const filters = element("div", "", "paper-board-filters");
  const search = element("input");
  search.id = "paper-board-search";
  search.type = "search";
  search.value = state.query;
  const searchLabel = element("label", "Search topics", "field");
  // Keep the visible label short while making the search purpose explicit.
  searchLabel.htmlFor = search.id;
  const unit = element("select");
  unit.id = "paper-board-unit";
  unit.add(new Option("All units", ""));
  for (const { unit: syllabusUnit } of stats.units.values()) unit.add(new Option(syllabusUnit.name, syllabusUnit.id));
  unit.value = state.unit;
  const unitLabel = element("label", "Unit", "field");
  unitLabel.htmlFor = unit.id;
  const clear = action("Clear filters", () => {
    search.value = "";
    unit.value = "";
    applyBoardFilters();
    search.focus({ preventScroll: true });
  }, "paper-board-more");
  filters.append(searchLabel, search, unitLabel, unit, clear);
  const status = element("p", "Tables filtered · overview covers the full subject and exam.", "paper-match-note");
  const filterLine = element("div", "", "paper-board-filter-line");
  filterLine.append(filters, status);
  root.append(filterLine);

  const board = element("div", "", "paper-board-grid");
  const topicsPanel = makeBoardPanel({
    id: "topics", title: "PYQ Topics", hint: "Qs = questions · Papers = distinct exams",
    columns: [["Topic"], ["Year", "paper-board-year"], ["Qs", "paper-board-number"], ["Papers", "paper-board-number"]],
    makeRow: (result) => observedBoardRow(result, subject, examKey),
  }, state);
  const priorityPanel = makeBoardPanel({
    id: "priority", title: "Priority Order", hint: "Papers → questions → known marks",
    columns: [["Rank", "paper-board-rank"], ["Topic"], ["Qs", "paper-board-number"], ["Papers", "paper-board-number"]],
    makeRow: (result) => rankedBoardRow(result, subject, examKey),
  }, state);
  const unobservedPanel = makeBoardPanel({
    id: "unobserved", title: "Not Yet Observed", hint: "Still part of the syllabus.",
    columns: [["Topic"]], groupByUnit: true,
    makeRow: (result) => {
      const row = element("tr");
      row.append(boardCell(result.topic.name));
      return row;
    },
  }, state);
  board.append(topicsPanel.panel, priorityPanel.panel, unobservedPanel.panel);
  const filterResult = element("p", "", "visually-hidden");
  filterResult.setAttribute("role", "status");
  root.append(board, filterResult);

  function applyBoardFilters(keepScroll = false) {
    state.query = search.value;
    state.unit = unit.value;
    const query = normalizePaperText(state.query);
    const match = ({ topic, unit }) => (!state.unit || unit.id === state.unit) &&
      normalizePaperText([topic.name, unit.name, ...(topic.aliases || [])].join(" ")).includes(query);
    const filtered = Boolean(state.query.trim() || state.unit);
    clear.hidden = !filtered;
    status.hidden = !filtered;
    const visibleObserved = observed.filter(match);
    const visibleUnobserved = notObserved.filter(match);
    const emptyObserved = filtered ? "No observed topics match these filters." : "No linked topics in these papers yet.";
    const emptyUnobserved = filtered ? "No unobserved topics match these filters." :
      results.length ? "Every syllabus topic has been observed." : "No syllabus topics yet.";
    topicsPanel.update(visibleObserved, emptyObserved, keepScroll);
    priorityPanel.update(ranked.filter(match), emptyObserved, keepScroll);
    unobservedPanel.update(visibleUnobserved, emptyUnobserved, keepScroll);
    filterResult.textContent = `${quantity(visibleObserved.length, "observed topic")} and ${quantity(visibleUnobserved.length, "unobserved topic")} shown.`;
  }
  search.addEventListener("input", () => applyBoardFilters());
  unit.addEventListener("change", () => applyBoardFilters());
  applyBoardFilters(true);
  return root;
}
