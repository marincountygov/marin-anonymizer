// The meta description of a record page (a department, a program, a regulation), for an app's Node build.
//
//   const { metaDescription } = require("../vendor/marinos/description.js");
//   metaDescription(record.description, `${record.name}, a Marin County department.`)
//   appDescription(appFolder)   // project.description from the app's marin.yml, for a page's <marin-app-header>
//
// Uses the data's own words, cut to the whole sentences that fit in 160 characters. When the first sentence alone is
// longer, or there is no text, it returns the built line instead. It never makes up text and never cuts a sentence.
// The rules are "Descriptions" in marin-digital-standards content-design/interface-writing.md.
"use strict";

const META_MAX = 160;

// A sentence ends at . ! or ? before a space and a capital letter, a digit or a quote, or at the end of the text.
// A period after a single capital letter (U.S., J. Smith) is not an end.
function sentences(text) {
  const found = [];
  let start = 0;
  const end = /[.!?]["'”’)]?(?=\s+["'“‘(]?[A-Z0-9]|\s*$)/g;
  let match;
  while ((match = end.exec(text))) {
    const before = text.slice(Math.max(0, match.index - 2), match.index);
    if (text[match.index] === "." && /(^|[\s.])[A-Z]$/.test(before)) continue;
    found.push(text.slice(start, match.index + match[0].length).trim());
    start = match.index + match[0].length;
  }
  const rest = text.slice(start).trim();
  if (rest) found.push(rest);
  return found.filter(Boolean);
}

function metaDescription(text, builtLine, max = META_MAX) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  let out = "";
  for (const sentence of sentences(clean)) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > max) break;
    out = next;
  }
  return out || String(builtLine || "").trim();
}

// The app description, written once as project.description in the app's marin.yml.
function appDescription(appFolder) {
  const fs = require("fs");
  const path = require("path");
  let inProject = false;
  for (const line of fs.readFileSync(path.join(appFolder, "marin.yml"), "utf8").split(/\r?\n/)) {
    if (/^\S/.test(line)) { inProject = line.split("#")[0].trim() === "project:"; continue; }
    const match = inProject && line.match(/^\s+description:\s*(.*)$/);
    if (!match) continue;
    let value = match[1].trim();
    if (value.startsWith('"') && value.endsWith('"')) value = JSON.parse(value);
    else if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1).replace(/''/g, "'");
    if (value) return value;
  }
  throw new Error("marin.yml has no project.description");
}

module.exports = { metaDescription, appDescription, sentences, META_MAX };
