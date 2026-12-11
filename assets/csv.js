/* Reads and writes CSV text. The page loads it before app.js as AnonymizerCsv; the tests load it in Node. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AnonymizerCsv = api;
})(typeof self !== "undefined" ? self : this, () => {
  "use strict";

  const DELIMITERS = [",", "\t", "|", ";"];
  // Cells beyond the last header are kept together in one field with this name, so nothing is lost.
  const EXTRA_FIELD = "__parsed_extra";

  /** Split text into rows of cells. Stops after maxRows. `problem` describes the first broken quote, if any. */
  function scan(text, delimiter, maxRows = Infinity) {
    const rows = [];
    const cellEnd = new RegExp(`[${delimiter === "|" ? "\\|" : delimiter}\\r\\n]`, "g");
    const nextCellEnd = (from) => {
      cellEnd.lastIndex = from;
      const match = cellEnd.exec(text);
      return match ? match.index : text.length;
    };
    let problem = "";
    let row = [];
    let position = 0;

    while (position < text.length && rows.length < maxRows) {
      let cell;
      if (text[position] === '"') {
        let close = text.indexOf('"', position + 1);
        while (close !== -1 && text[close + 1] === '"') close = text.indexOf('"', close + 2);
        if (close === -1) {
          problem = problem || `A quoted value in row ${rows.length + 1} is not closed.`;
          close = text.length;
        }
        cell = text.slice(position + 1, close).replaceAll('""', '"');
        const end = nextCellEnd(Math.min(close + 1, text.length));
        // Spaces between the closing quote and the next delimiter are ignored; anything else is an error.
        if (text.slice(close + 1, end).trim()) {
          problem = problem || `Row ${rows.length + 1} has text after a closing quote.`;
        }
        position = end;
      } else {
        const end = nextCellEnd(position);
        cell = text.slice(position, end);
        position = end;
      }
      row.push(cell);

      if (text[position] === delimiter) {
        position += 1;
        if (position < text.length) continue;
        row.push(""); // The file ends right after a delimiter: the last cell is blank.
      } else if (text[position] === "\r" && text[position + 1] === "\n") {
        position += 2;
      } else {
        position += 1;
      }
      rows.push(row);
      row = [];
    }
    return { rows, problem };
  }

  function isBlankRow(row) {
    return row.join("").trim() === "";
  }

  /** The delimiter that gives the first rows the steadiest number of cells, at least two on average. If none does, the
   * one that splits the header into the most cells; a comma when the file has one column. */
  function detectDelimiter(text) {
    let best = { delimiter: "", change: Infinity, width: 0 };
    let header = { delimiter: ",", width: 1 };
    DELIMITERS.forEach((delimiter) => {
      const { rows, problem } = scan(text, delimiter, 10);
      const widths = rows.filter((row) => !isBlankRow(row)).map((row) => row.length);
      if (problem || !widths.length) return; // Quotes that do not fit this delimiter mean it is another one.
      const width = widths.reduce((total, count) => total + count, 0) / widths.length;
      const change = widths.reduce((total, count, index) => total + (index ? Math.abs(count - widths[index - 1]) : 0), 0);
      if (width >= 2 && change <= best.change && width > best.width) best = { delimiter, change, width };
      if (widths[0] > header.width) header = { delimiter, width: widths[0] };
    });
    return best.delimiter || header.delimiter;
  }

  /** A repeated field name gets a number: name, name_1, name_2. */
  function uniqueHeaders(names) {
    const counts = new Map();
    const used = new Set();
    return names.map((name) => {
      const count = counts.get(name) || 0;
      counts.set(name, count + 1);
      let unique = count ? `${name}_${count}` : name;
      while (used.has(unique)) unique = `${unique}_${count}`;
      used.add(unique);
      return unique;
    });
  }

  /** Read CSV text with a header row. Returns { records, unevenRows }; unevenRows counts the rows that are longer or
   * shorter than the header. Rows with nothing in them are skipped. Throws when a quoted value is broken. */
  function parse(text) {
    const { rows, problem } = scan(text, detectDelimiter(text));
    if (problem) throw new Error(`The CSV file could not be read. ${problem}`);
    const [first = [], ...body] = rows.filter((row) => !isBlankRow(row));
    const headers = uniqueHeaders(first);
    let unevenRows = 0;
    const records = body.map((row) => {
      const record = {};
      row.slice(0, headers.length).forEach((cell, index) => { record[headers[index]] = cell; });
      if (row.length > headers.length) record[EXTRA_FIELD] = row.slice(headers.length);
      if (row.length !== headers.length) unevenRows += 1;
      return record;
    });
    return { records, unevenRows };
  }

  function formatCell(value) {
    if (value === null || value === undefined) return "";
    const text = String(value);
    return /[",\r\n﻿]|^ | $/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  }

  /** Write records as comma-separated text with a header row. A record without a field gets a blank cell. */
  function stringify(records, headers) {
    const lines = [headers.map(formatCell).join(",")];
    records.forEach((record) => lines.push(headers.map((header) => formatCell(record[header])).join(",")));
    return lines.join("\r\n");
  }

  return Object.freeze({ parse, stringify });
});
