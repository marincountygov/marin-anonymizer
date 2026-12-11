// Checks the app's own CSV reader and writer and its sample values. Run: node tests/test_data_files.js
"use strict";
const assert = require("node:assert/strict");
const Csv = require("../assets/csv.js");
const Samples = require("../assets/samples.js");

function reads(text, records, unevenRows = 0) {
  assert.deepEqual(Csv.parse(text), { records, unevenRows }, JSON.stringify(text));
}

// Quotes, commas and line breaks inside a value.
reads('id,note\n1,"a, b"\n2,"say ""hi"""\n3,"one\r\ntwo"\n', [{ id: "1", note: "a, b" }, { id: "2", note: 'say "hi"' }, { id: "3", note: "one\r\ntwo" }]);
reads('id,note\n1,""\n2,""""\n3,"a" ,\n', [{ id: "1", note: "" }, { id: "2", note: '"' }, { id: "3", note: "a", __parsed_extra: [""] }], 1);
reads('id,size\n1,5" pipe\n', [{ id: "1", size: '5" pipe' }]);
// Spaces and leading zeros are kept.
reads("id,name\n0001, Ana \n", [{ id: "0001", name: " Ana " }]);
// Every kind of line ending, with and without one at the end.
for (const end of ["\n", "\r\n", "\r"]) {
  reads(["a,b", "1,2", "3,"].join(end), [{ a: "1", b: "2" }, { a: "3", b: "" }]);
  reads(["a,b", "1,2", "3,", ""].join(end), [{ a: "1", b: "2" }, { a: "3", b: "" }]);
}
// Blank rows are skipped, before the header too.
reads("\n\na,b\n\n1,2\n , \n,\n3,4\n\n", [{ a: "1", b: "2" }, { a: "3", b: "4" }]);
// Other delimiters, and one that appears inside a value.
for (const mark of ["\t", "|", ";"]) reads(`a${mark}b\n"x${mark}y"${mark}1,5\n`, [{ a: `x${mark}y`, b: "1,5" }]);
reads("a;b\nonly\n", [{ a: "only" }], 1);
// One column.
reads("email\nana@example.com\nbo@example.com\n", [{ email: "ana@example.com" }, { email: "bo@example.com" }]);
// Repeated field names, quoted or not, each keep their column.
reads('name,"name",name\na,b,c\n', [{ name: "a", name_1: "b", name_2: "c" }]);
// Rows longer or shorter than the header are kept and counted.
reads("a,b\n1\n1,2,3,4\n", [{ a: "1" }, { a: "1", b: "2", __parsed_extra: ["3", "4"] }], 2);
// Header only, and nothing at all.
reads("a,b\n", []);
reads("", []);
// Broken quotes stop the file instead of shifting values into the wrong field.
assert.throws(() => Csv.parse('a,b\n1,"open\n2,3\n'), /row 2 is not closed/);
assert.throws(() => Csv.parse('a,b\n"1"x,2\n'), /Row 2 has text after a closing quote/);

// Writing: quotes only where needed, CRLF between rows, every header in every row.
assert.equal(
  Csv.stringify([{ a: "1" }, { a: 'x "y"', b: "p,q", c: " z" }, { a: "l\nm", b: null, c: "é" }], ["a", "b", "c"]),
  'a,b,c\r\n1,,\r\n"x ""y""","p,q"," z"\r\n"l\nm",,é'
);
// What is written reads back the same.
const tricky = ['"', ",", "\n", "\r", "\r\n", " a ", '""', "'", "😀", "a;b", "a|b", "\t", "0001", "=1+1"].map((value, index) => ({ id: String(index), value, end: "x" }));
assert.deepEqual(Csv.parse(Csv.stringify(tricky, ["id", "value", "end"])).records, tricky);

// Sample values: the right shape, and nothing a real person could own.
const SHAPES = {
  fake_name: /^[A-Z][a-z]+ [A-Z][a-z]+$/,
  fake_email: /^[a-z]+\.[a-z]+\d{1,2}@example\.(com|net|org)$/,
  fake_phone: /^[2-9](?!11)\d\d-555-01\d\d$/,
  fake_address: /^\d{3,4} [A-Z][a-z]+ [A-Z][a-z]+$/,
  fake_date: /^\d{4}-\d\d-\d\d$/
};
const today = new Date().toISOString().slice(0, 10);
for (const [action, shape] of Object.entries(SHAPES)) {
  for (let count = 0; count < 2000; count += 1) {
    const value = Samples.make(action);
    assert.match(value, shape, action);
    if (action === "fake_date") assert.ok(value < today, `${value} is in the past`);
  }
}
assert.throws(() => Samples.make("toString"), /Unknown anonymization action/);

console.log("CSV reader, CSV writer and sample values: PASS");
