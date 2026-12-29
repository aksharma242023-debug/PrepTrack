const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// Mirror the browser's shared script scope without opening a real student workspace.
module.exports = function loadScripts() {
  const context = vm.createContext({ crypto: globalThis.crypto, structuredClone });
  for (const file of ["workspace.js", "syllabus.js", "pdf-layout.js", "ocr.js", "image-pages.js", "papers.js", "matching.js", "paper-dashboard.js",
    "preparation.js", "question-bank.js", "roadmap.js", "planner.js", "study-sessions.js"]) {
    const code = fs.readFileSync(path.join(__dirname, "../..", file), "utf8");
    vm.runInContext(code, context, { filename: file });
  }
  context.exams = vm.runInContext("exams", context);
  return context;
};
