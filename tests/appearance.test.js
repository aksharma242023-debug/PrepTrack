const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(require.resolve("../appearance.js"), "utf8");
const key = "preptrack.appearance";

// The head script must resolve the theme before any controls exist.
function openPage(saved, blocked = false) {
  const records = new Map([[key, saved], ["academic", "untouched"]]);
  const dataset = {};
  const status = {};
  const events = {};
  const system = { matches: true, addEventListener(_, fn) { events.system = fn; } };
  const panel = {
    querySelectorAll: () => [],
    addEventListener(event, fn) { events[event] = fn; },
    outerHTML: '<g id="pt-mark"><path fill="var(--mark-base)"/></g>'
  };
  vm.runInNewContext(source, {
    window: { matchMedia: () => system },
    document: {
      documentElement: { dataset },
      addEventListener(event, fn) { events[event] = fn; },
      getElementById: id => id === "appearance-status" ? status : panel,
      querySelector: () => ({})
    },
    getComputedStyle: () => ({ getPropertyValue: () => dataset.theme === "dark" ? "#123" : "#abc" }),
    localStorage: {
      getItem(k) { if (blocked) throw Error(); return records.get(k); },
      setItem(k, v) { if (blocked) throw Error(); records.set(k, v); }
    }
  });
  return { dataset, records, status, events, system,
    icon: () => decodeURIComponent(panel.href),
    select(name, value) { events.change({ target: { name, value } }); } };
}

test("the favicon carries the shared mark and refreshes its own colours", () => {
  const page = openPage();
  page.events.DOMContentLoaded();
  assert.match(page.icon(), /--mark-base:#abc/);
  page.select("mode", "dark");
  assert.match(page.icon(), /--mark-base:#123/);
  assert.match(page.icon(), /<g id="pt-mark">/);
});

test("missing, malformed and unsupported preferences start in light olive", () => {
  for (const raw of [undefined, "{", "null", "[]", '{"mode":"dark","palette":"pink"}',
    '{"mode":"auto","palette":"ocean"}']) {
    assert.deepEqual(openPage(raw).dataset, { theme: "light", palette: "olive" });
  }
});

test("system tracks changes before DOM ready while explicit modes stay fixed", () => {
  const page = openPage('{"mode":"system","palette":"amber"}');
  assert.deepEqual(page.dataset, { theme: "dark", palette: "amber" });
  page.system.matches = false;
  page.events.system();
  assert.equal(page.dataset.theme, "light");
  page.events.DOMContentLoaded();
  page.select("mode", "dark");
  page.events.system();
  assert.equal(page.dataset.theme, "dark");
});

test("all ten choices round-trip and reset changes only appearance", () => {
  const page = openPage();
  page.events.DOMContentLoaded();
  for (const theme of ["dark", "light"]) {
    page.select("mode", theme);
    for (const palette of ["olive", "graphite", "lavender", "ocean", "amber"]) {
      page.select("palette", palette);
      assert.deepEqual(openPage(page.records.get(key)).dataset, { theme, palette });
    }
  }
  page.events.click();
  assert.deepEqual(JSON.parse(page.records.get(key)), { mode: "light", palette: "olive" });
  assert.deepEqual([...page.records.keys()], [key, "academic"]);
  assert.equal(page.records.get("academic"), "untouched");
});

test("blocked storage keeps live changes and explains the limitation", () => {
  const page = openPage(null, true);
  page.events.DOMContentLoaded();
  page.select("mode", "dark");
  assert.equal(page.dataset.theme, "dark");
  assert.match(page.status.textContent, /page only/);
});
