const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const html = read("index.html");
const help = html.slice(html.indexOf('<section id="help"'), html.indexOf("</main>"));

test("developer details stay in Help and out of academic views and print templates", () => {
  const personal = /Amit Kumar|aksharma242023-debug|amitsharma11-tech|buildwithamitsharma/i;
  assert.match(help, /© 2026 Amit Kumar · PrepTrack/);
  assert.doesNotMatch(html.replace(help, "") + read("print.js"), personal);
  assert.match(html, /class="help-link" href="#help"/);
  assert.match(help, /href="#backup"/);
  assert.equal(html.match(/data-version/g).length, 2);
});

test("professional links are isolated and feedback emails carry only a subject", () => {
  const profiles = [...help.matchAll(/<a href="(https:[^"]+)"([^>]*)>/g)];
  assert.deepEqual(profiles.map(m => m[1]), [
    "https://github.com/aksharma242023-debug", "https://www.linkedin.com/in/amitsharma11-tech"
  ]);
  for (const [, , attrs] of profiles) {
    assert.match(attrs, /target="_blank"/);
    assert.match(attrs, /rel="noopener noreferrer"/);
  }
  const mail = [...help.matchAll(/href="(mailto:[^"]+)"/g)].map(m => new URL(m[1]));
  assert.deepEqual(mail.map(m => m.searchParams.get("subject")), [
    "PrepTrack enquiry", "PrepTrack issue report", "PrepTrack improvement suggestion"
  ]);
  for (const message of mail) {
    assert.equal(message.pathname, "buildwithamitsharma@gmail.com");
    assert.deepEqual([...message.searchParams.keys()], ["subject"]);
  }
});

test("local license downloads and the third-party index resolve to bundled files", () => {
  const downloads = [...help.matchAll(/href="([^"]+)" download/g)].map(m => m[1]);
  assert.deepEqual(downloads, ["LICENSE", "THIRD_PARTY.md", "vendor/tesseract/ADDITIONAL-NOTICES.txt"]);
  assert.match(read("LICENSE"), /^MIT License\s+Copyright \(c\) 2026 Amit Kumar/);
  const index = read("THIRD_PARTY.md");
  assert.match(index, /Independent JPEG Group/);
  for (const [, file] of index.matchAll(/\]\(\.\/(vendor\/[^)]+)\)/g)) {
    assert.ok(read(file).trim().length, file);
  }
  const notices = read(downloads[2]);
  assert.doesNotMatch(notices, /curl: \(|<!doctype html/i);
  for (const name of ["ieee754", "libjpeg", "Leptonica", "OpenLibm", "libpng", "zlib"]) {
    assert.ok(notices.includes(name), name);
  }
});
