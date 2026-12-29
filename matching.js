"use strict";

const matchingStopWords = new Set("a an at by in is it on or to as based example following given option correct algorithm approach cost model protocol program problem question result step about after and are both can candidate compare command concept core data database dbms define describe discuss effect each explain find for foreign from have how into introduction its key level main management method more name one operation primary process query relation relational role secondary show some sql super system table technique technology that the their them they this through transaction two type use using used view what when where which who why will with work write".split(" "));
const specificPhrases = new Set(["database management system", "relational database management system", "primary key", "candidate key", "foreign key", "super key", "composite key"]);
const topicConcepts = [
  { topics: ["atomicity consistency isolation durability", "atomicity consistency isolation and durability", "acid properties"], terms: ["acid properties", "acid"] },
  { topics: ["concurrency control", "validation based protocol", "optimistic concurrency control"],
    terms: ["validation based protocol", "validation based concurrency control", "optimistic concurrency control"] },
  { topics: ["shortest path", "dijkstra", "graph algorithms"], terms: ["dijkstra", "dijkstras"] },
  { topics: ["breadth first search", "bfs"], terms: ["breadth first search", "bfs"] },
  { topics: ["depth first search", "dfs"], terms: ["depth first search", "dfs"] },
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
  word = word.replace(/isation(s?)$/, "ization$1");
  if (word === "dependencies" || word === "dependency") return "dependency";
  if (word === "entities" || word === "entity") return "entity";
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (/(ches|shes|xes|sses|zzes)$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !/(ss|us|is|ms)$/.test(word)) return word.slice(0, -1);
  return word;
}

function paperWords(text) {
  return normalizePaperText(text.replace(/[’']s\b/gi, "")).split(" ").filter(Boolean).map(paperWord);
}

// Options sometimes remain in the stem after pasting a single line.
function paperEvidenceText(input) {
  const q = typeof input === "string" ? { text: input } : input;
  const options = /(?:^|[\s?:])(?:\(a\)|a[).:]|\(1\)|1[).:])\s*(?=.+?(?:\s|^)(?:\(b\)|b[).:]|\(2\)|2[).:]))/is;
  const stem = q.text.split(options)[0];
  if (q.kind === "mcq" || q.options?.length || stem !== q.text) return stem;
  return [stem, ...(q.tasks || [])].join(" | ");
}

// Build once per batch so an edited syllabus is always picked up on the next run.
function paperTopicIndex(subject) {
  return paperTopicEntries(subject).map(({ topic, unit }) => {
    const terms = [];
    // 5 = explicit name or alias, 4 = recognised concept, 2 = review clue only.
    function add(term, score, uppercaseOnly = false) {
      const words = paperWords(term);
      const key = words.join(" ");
      if (!specificPhrases.has(key) && !words.some(word => word.length >= 2 && !matchingStopWords.has(word))) return;
      terms.push({ term, words, key, score, uppercaseOnly });
    }
    add(topic.name, 5);
    for (const alias of topic.aliases || []) add(alias, 5);

    const name = paperWords(topic.name).join(" ");
    const group = topic.name.split(/[(),;/]|\.(?=\s)|:\s*|\s+(?:and|&)\s+/i);
    for (const part of group) {
      const term = part.trim();
      if (!term) continue;
      const tokens = paperWords(term);
      if (group.length > 1) add(term, 4);
      // Require capitals for inferred initials so ordinary words don't match.
      const initials = tokens.filter(word => !["of", "the", "and"].includes(word))
        .map(word => word[0]).join("").toUpperCase();
      if (initials.length >= 3 && initials.length <= 7) add(initials, 4, true);
    }
    for (const concept of topicConcepts) {
      if (concept.exact === normalizePaperText(topic.name) || concept.topics?.some(term =>
        (" " + name + " ").includes(" " + paperWords(term).join(" ") + " "))) {
        for (const term of concept.terms) add(term, 4);
      }
    }
    // Isolated fragments can guide review, never promote them by proximity.
    for (const word of new Set(paperWords(topic.name))) {
      if (word.length >= 3) add(word, 2);
    }
    return { topic, unit, terms };
  });
}

function suggestPaperTopics(input, subject, index = paperTopicIndex(subject)) {
  const text = paperEvidenceText(input);
  const sentence = " " + text.split(" | ").map(part => paperWords(part).join(" ")).join(" | ") + " ";
  const capitals = new Set(text.match(/\b[A-Z]{3,7}\b/g));
  const matches = [];
  for (const { topic, unit, terms } of index) {
    const hits = new Map();
    for (const hit of terms) {
      if (hit.uppercaseOnly && !capitals.has(hit.term)) continue;
      if (!sentence.includes(" " + hit.key + " ")) continue;
      if ((hits.get(hit.key)?.score || 0) < hit.score) hits.set(hit.key, hit);
    }
    const evidence = [...hits.values()].sort((a, b) => b.score - a.score || b.words.length - a.words.length);
    if (evidence.length) matches.push({
      topic, unit, evidence, terms: evidence.map(hit => hit.term), score: evidence[0].score,
    });
  }
  return matches.sort((a, b) => b.score - a.score || b.evidence.length - a.evidence.length ||
    a.topic.name.localeCompare(b.topic.name));
}

function autoPaperMatches(suggestions) {
  // Prefer a full phrase over its fragment. Equal claims stay unresolved.
  function competes(hit, rival) {
    if (rival.score < 4) return false;
    if (rival.key === hit.key) return rival.score >= hit.score;
    return (" " + rival.key + " ").includes(" " + hit.key + " ");
  }

  // Each additional topic needs at least one independent strong match.
  return suggestions.filter(candidate => candidate.evidence.some(hit => {
    if (hit.score < 4) return false;
    return !suggestions.some(other => other !== candidate &&
      other.evidence.some(rival => competes(hit, rival)));
  }));
}

function suggestedPaperUnit(question, subject, suggestions) {
  // A printed unit may break a tie. Question numbers never identify a unit.
  const label = question.sourceUnit?.trim() || "";
  const number = matchUnitHeading(label)?.number;
  const printed = subject.units.filter(unit => label && (unit.name.toLowerCase() === label.toLowerCase() ||
    (number && matchUnitHeading(unit.name)?.number === number)));
  const hint = printed.length === 1 ? printed[0] : null;
  const best = suggestions[0];
  if (!best) return hint;
  const leaders = suggestions.filter(item => item.score === best.score && item.evidence.length === best.evidence.length);
  const units = new Set(leaders.map(item => item.unit));
  if (units.size === 1) return best.unit;
  return units.has(hint) ? hint : null;
}

function paperMatchState(question, subject, index) {
  const manual = question.topicIds;
  const automatic = question.autoTopicIds || [];
  const rejected = question.rejectedTopicIds || [];
  const candidates = suggestPaperTopics(question, subject, index);
  const suggestions = candidates.filter(({ topic }) => !rejected.includes(topic.id));
  const hasLinks = manual.length || automatic.length;
  const uncertain = suggestions.filter(({ topic, score }) =>
    !manual.includes(topic.id) && !automatic.includes(topic.id) && (!hasLinks || score >= 4));
  const status = manual.length ? "manual" : automatic.length ? "automatic" : uncertain.length ? "uncertain" : "unmatched";
  const state = manual.length || automatic.length ? "matched" : uncertain.length ? "ambiguous" : "unmatched";
  return { state, status, suggestions, uncertain };
}

function reanalysePaper(paper, subject, index = paperTopicIndex(subject)) {
  for (const question of paper.questions) {
    const rejected = new Set(question.rejectedTopicIds || []);
    const suggestions = suggestPaperTopics(question, subject, index);
    // A rejected candidate remains competing evidence; rejection is not evidence
    // that another candidate should become automatic.
    question.autoTopicIds = autoPaperMatches(suggestions).map(({ topic }) => topic.id)
      .filter((id) => !question.topicIds.includes(id) && !rejected.has(id));
  }
}
