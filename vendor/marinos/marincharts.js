// MarinOS charts. Every chart in every app is drawn here, as SVG, with no outside library. Three parts:
//   layout   takes the data and a width and returns shapes and words. It never touches the page, so Node tests it.
//   SVG      puts those shapes on the page (createElementNS and textContent only).
//   picture  puts the same shapes on a canvas, for Copy image and Download PNG.
// In the browser: marinChart(element, spec) draws a chart into the element, and calling it again redraws it.
// The App Shell loads this file when the first chart comes into view. The rules are "Charts" in docs/components.md.
//
//   marinChart(element, { title: "Top sources", kind: "bars", labels: ["Marin IJ", "Point Reyes Light"],
//     series: [{ name: "Mentions", values: [120, 85] }], format: "number" })
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else Object.assign(root, factory());
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const KINDS = ["line", "bars", "columns"];
  const MAX_BARS = 100;
  const MAX_POINTS = 800;
  const SERIES_COLORS = 6;
  // Series differ by more than color: each line has its own dash, and series are named directly (at a line's end, on
  // the first group of bars or columns) when there is room, or in a legend.
  const DASHES = ["", "7 4", "2 3", "9 3 2 3"];
  const MINUS = "−";

  // ---- Data ---------------------------------------------------------------------------------------------------

  const numberOrNull = (value) => (typeof value === "number" && Number.isFinite(value) ? value : null);

  /** The spec, checked and capped, or null when there is nothing to draw. A value that is not a number is missing. */
  function normalize(spec) {
    if (!spec || !Array.isArray(spec.labels) || !spec.labels.length || !Array.isArray(spec.series) || !spec.series.length) return null;
    const kind = KINDS.includes(spec.kind) ? spec.kind : "line";
    const series = spec.series.filter((one) => one && Array.isArray(one.values)).slice(0, 12);
    if (!series.length) return null;
    const most = Math.max(1, Math.floor((kind === "line" ? MAX_POINTS : MAX_BARS) / series.length));
    const total = spec.labels.length;
    const count = Math.min(total, most);
    const pick = (list, fn) => Array.from({ length: count }, (_, i) => fn(Array.isArray(list) ? list[i] : undefined));
    const out = {
      kind,
      title: String(spec.title || ""),
      axis: String(spec.axis || "Label"),
      unit: String(spec.unit || ""),
      table: spec.table !== false,
      format: spec.format === "currency" ? "currency" : "number",
      labels: spec.labels.slice(0, count).map((label) => String(label ?? "")),
      series: series.map((one, s) => ({
        name: String(one.name || (series.length > 1 ? `Series ${s + 1}` : "Value")),
        values: pick(one.values, numberOrNull),
        margins: Array.isArray(one.margins) ? pick(one.margins, numberOrNull) : null,
        texts: Array.isArray(one.texts) ? pick(one.texts, (text) => (text == null ? null : String(text))) : null,
      })),
      total,
      shown: count,
    };
    if (!out.series.some((one) => one.values.some((value) => value !== null))) return null;
    // The sentence is always made here, from the numbers: never written by hand or by AI.
    out.summary = summarize(out);
    return out;
  }

  function formatValue(value, format, short) {
    if (value === null || value === undefined) return "";
    const sign = value < 0 ? MINUS : "";
    const abs = Math.abs(value);
    const trim = (n, digits) => n.toFixed(digits).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
    const unit = format === "currency" ? "$" : "";
    if (short && abs >= 1e9) return `${sign}${unit}${trim(abs / 1e9, 1)}B`;
    if (short && abs >= 1e6) return `${sign}${unit}${trim(abs / 1e6, abs >= 1e8 ? 0 : 1)}M`;
    if (short && abs >= 1e4) return `${sign}${unit}${trim(abs / 1e3, 0)}K`;
    if (format === "currency") return `${sign}$${abs.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
    return `${sign}${abs.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  }

  /** A value as the table and the readout give it: the value's own words, else the whole amount, and its margin. */
  function valueWords(data, one, i) {
    if (one.values[i] === null) return "No data";
    const m = one.margins?.[i];
    return `${one.texts?.[i] ?? formatValue(one.values[i], data.format)}${m ? ` (± ${formatValue(m, data.format)})` : ""}`;
  }

  /** The result in one sentence, made from the numbers. */
  function summarize(data) {
    if (data.series.length > 1) {
      return `${data.series.map((one) => `${one.name} totals ${formatValue(one.values.reduce((a, b) => a + (b || 0), 0), data.format)}`).join("; ")}.`;
    }
    const first = data.series[0];
    const known = first.values.map((value, i) => [value, i]).filter(([value]) => value !== null);
    const [, at] = known.reduce((best, item) => (item[0] > best[0] ? item : best));
    const top = first.texts?.[at] ?? formatValue(first.values[at], data.format);
    if (data.kind === "line") {
      const total = first.texts ? "" : `${formatValue(known.reduce((a, [b]) => a + b, 0), data.format)} total, `;
      return `${total}${total ? "peaking" : "Peaking"} at ${top} on ${data.labels[at]}.`;
    }
    return `Largest: ${data.labels[at]} at ${top}, of ${data.labels.length} shown.`;
  }

  /** What the readout says at label i: where it is ("3 of 30") and each value; on a line, its change from the label before. */
  function describe(data, i) {
    const many = data.series.length > 1;
    const before = i > 0 ? data.labels[i - 1] : "";
    const lines = data.series.map((one) => {
      let words = valueWords(data, one, i);
      const now = one.values[i];
      const was = i > 0 ? one.values[i - 1] : null;
      if (data.kind === "line" && now !== null && was !== null && !one.texts) {
        const change = Number((now - was).toPrecision(12));
        words += change === 0 ? `, same as ${before}` : `, ${change > 0 ? "up" : "down"} ${formatValue(Math.abs(change), data.format)} from ${before}`;
      }
      return `${many ? `${one.name}: ` : ""}${words}`;
    });
    return { label: data.labels[i], position: `${i + 1} of ${data.labels.length}`, lines };
  }

  /** Rows for CSV, JSON, Text and Markdown: the axis and each series, then one row for each label, values as written in the data. */
  function rows(data) {
    if (!data) return [];
    return [
      [data.axis, ...data.series.map((one) => one.name)],
      ...data.labels.map((label, i) => [label, ...data.series.map((one) => (one.values[i] === null ? "" : String(one.values[i])))]),
    ];
  }

  // ---- Layout -------------------------------------------------------------------------------------------------

  /** Round steps from lo to hi, always through zero. All whole numbers: steps are whole too. */
  function ticks(lo, hi, target, whole) {
    lo = Math.min(0, lo);
    hi = Math.max(0, hi);
    if (lo === hi) hi = 1;
    const raw = (hi - lo) / Math.max(1, target);
    const power = 10 ** Math.floor(Math.log10(raw));
    const f = raw / power;
    let step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * power;
    if (whole) step = Math.max(1, Math.round(step));
    const min = Math.floor(lo / step + 1e-9) * step;
    const max = Math.ceil(hi / step - 1e-9) * step;
    const values = [];
    for (let v = min, guard = 0; v <= max + step / 2 && guard < 50; v += step, guard += 1) values.push(Number(v.toPrecision(12)));
    return { min: values[0], max: values[values.length - 1], step, values };
  }

  /**
   * Words on as many lines as they need within `width`. A word wider than the line breaks after a hyphen
   * ("Lagunitas-" "Forest"); one that still does not fit keeps a line to itself: never cut.
   */
  function wrap(text, width, measure) {
    const lines = [];
    const add = (piece, glued) => {
      const last = lines[lines.length - 1];
      const joined = `${last}${glued ? "" : " "}${piece}`;
      if (last !== undefined && measure(joined) <= width) lines[lines.length - 1] = joined;
      else lines.push(piece);
    };
    String(text).split(/\s+/).filter(Boolean).forEach((word) => {
      const parts = measure(word) > width ? word.split(/(?<=-)/) : [word];
      parts.forEach((part, i) => add(part, i > 0));
    });
    return lines.length ? lines : [""];
  }

  /**
   * Shapes for `data` (from normalize) at `width` pixels with text `fontSize` pixels high. `measure(text)` gives a word's width;
   * without it, an estimate. Returns { width, height, shapes, slots, horizontal }. A slot is one label's place, for the readout every chart has.
   */
  function layout(data, options = {}) {
    const width = Math.max(120, options.width || 600);
    const fs = options.fontSize || 14;
    const measure = options.measure || ((text) => String(text).length * fs * 0.58);
    const lineH = Math.round(fs * 1.35);
    const base = Math.round(fs * 0.95); // baseline below the top of a line of text
    const shapes = [];
    const slots = [];
    const text = (x, y, words, anchor = "start", color = "text") => shapes.push({ t: "text", x, y, text: words, a: anchor, c: color });
    const n = data.labels.length;
    const many = data.series.length;
    const all = [];
    data.series.forEach((one) => one.values.forEach((value, i) => {
      if (value === null) return;
      const margin = one.margins?.[i] || 0;
      all.push(value - margin, value + margin);
    }));
    const whole = all.every((value) => Number.isInteger(value));
    // With several series, the first group of bars names each series beside its value (a direct label).
    const valueText = (one, i, short) => `${many > 1 && i === 0 && data.kind === "bars" ? `${one.name}: ` : ""}${one.texts?.[i] ?? formatValue(one.values[i], data.format, short)}`;
    const short = false; // Value labels give the whole amount; only the axis is short ($16M).
    let y = 0;

    // Several lines are named at their ends when there is room (direct labels); then no legend is needed.
    const nameW = Math.max(...data.series.map((one) => measure(one.name)));
    const endLabels = data.kind === "line" && many > 1 && nameW + 14 <= width * 0.3;
    // Otherwise the legend names every series, with its line or swatch, in the order the bars stand in each group.
    // A name too wide for the chart wraps under itself, so it never runs past the chart's edge.
    if (many > 1 && !endLabels) {
      const keyW = fs * 1.4 + 6;
      let x = 0;
      let rowLines = 1;
      data.series.forEach((one, s) => {
        const lines = wrap(one.name, width - keyW, measure);
        const w = keyW + Math.max(...lines.map((piece) => measure(piece)));
        if (x > 0 && (x + w > width || lines.length > 1)) { x = 0; y += rowLines * lineH; rowLines = 1; }
        if (data.kind === "line") shapes.push({ t: "path", d: [[x, y + lineH / 2], [x + fs * 1.4, y + lineH / 2]], s, dash: DASHES[s % DASHES.length] });
        else shapes.push({ t: "rect", x, y: y + (lineH - fs) / 2, w: fs, h: fs, s });
        lines.forEach((piece, l) => text(x + keyW, y + l * lineH + base, piece));
        rowLines = Math.max(rowLines, lines.length);
        x += w + fs;
      });
      y += rowLines * lineH + Math.round(fs * 0.5);
    }

    if (data.kind === "bars") {
      const longest = Math.max(...data.labels.map((label) => measure(label)));
      const valueW = Math.max(...data.series.flatMap((one) => one.values.map((v, i) => (v === null ? 0 : measure(valueText(one, i, short)))))) + 8;
      const negative = all.some((v) => v < 0);
      // Room for the whole name, up to 40% of the width, and never less than its longest word, which cannot wrap.
      const widestWord = Math.max(...data.labels.flatMap((label) => String(label).split(/\s+/).map((word) => measure(word))));
      let labelW = Math.max(Math.min(longest, width * 0.4), widestWord);
      // Narrow, or long names: each name goes on its own line above its bars.
      const stacked = width - labelW - valueW * (negative ? 2 : 1) - 12 < width * 0.4;
      if (stacked) labelW = width;
      const x0 = (stacked ? 0 : labelW + 12) + (negative ? valueW : 0);
      const x1 = width - valueW;
      const tickW = measure(formatValue(all.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0), data.format, true)) + fs;
      const scale = ticks(Math.min(...all), Math.max(...all), Math.max(2, Math.min(6, Math.floor((x1 - x0) / tickW))), whole);
      const xOf = (v) => x0 + ((v - scale.min) / (scale.max - scale.min)) * (x1 - x0);
      const barH = Math.round(fs * 1.4);
      const top = y;
      data.labels.forEach((label, i) => {
        const lines = wrap(label, labelW, measure);
        const start = y;
        lines.forEach((line, l) => text(stacked ? 0 : labelW, y + l * lineH + base, line, stacked ? "start" : "end"));
        let barY = stacked ? y + lines.length * lineH + 2 : y;
        const rowH = stacked ? lines.length * lineH + 2 + many * barH : Math.max(lines.length * lineH, many * barH);
        if (!stacked) barY = y + (rowH - many * barH) / 2;
        data.series.forEach((one, s) => {
          const v = one.values[i];
          if (v === null) return;
          const a = xOf(Math.min(0, v));
          const b = xOf(Math.max(0, v));
          shapes.push({ t: "rect", x: a, y: barY + s * barH + 2, w: Math.max(1, b - a), h: barH - 4, s, i });
          const m = one.margins?.[i];
          if (m) bar(shapes, xOf(v - m), xOf(v + m), barY + s * barH + barH / 2, true);
          text(v < 0 ? a - 4 : b + 4 + (m ? xOf(v + m) - b : 0), barY + s * barH + barH / 2 + fs * 0.35, valueText(one, i, short), v < 0 ? "end" : "start");
        });
        slots.push({ i, label, x: 0, y: start, w: width, h: rowH });
        y += rowH + Math.round(fs * 0.5);
      });
      const bottom = y;
      let edge = -Infinity; // the right end of the last axis number; one that would touch it is left out
      scale.values.forEach((v) => {
        shapes.unshift({ t: "line", x1: xOf(v), y1: top, x2: xOf(v), y2: bottom, c: v === 0 ? "axis" : "grid" });
        const words = formatValue(v, data.format, true);
        const w = measure(words);
        const x = Math.min(width - w / 2, Math.max(w / 2, xOf(v))); // kept inside the chart
        if (x - w / 2 < edge + fs * 0.5) return;
        edge = x + w / 2;
        text(x, bottom + base + 2, words, "middle", "muted");
      });
      // The unit the values are in, under the axis numbers: wrapped, and kept inside the chart.
      const unitLines = data.unit ? wrap(data.unit, width, measure) : [];
      unitLines.forEach((one, l) => {
        const half = measure(one) / 2;
        text(Math.min(width - half, Math.max(half, (x0 + x1) / 2)), bottom + lineH * (l + 1) + base + 2, one, "middle", "muted");
      });
      return { width, height: bottom + lineH * (unitLines.length + 1) + 4, shapes, slots, horizontal: true };
    }

    // Columns and lines share a value axis on the left and the labels along the bottom.
    // Taller as the text grows, so the axis numbers never touch at 200% text; fewer steps when room is short.
    const plotH = Math.max(160, Math.round(fs * 11), Math.min(320, Math.round(width * 0.55)));
    const scale = ticks(Math.min(...all), Math.max(...all), Math.max(2, Math.min(5, Math.floor(plotH / (lineH * 1.6)))), whole);
    const tickW = Math.max(...scale.values.map((v) => measure(formatValue(v, data.format, true))));
    const x0 = tickW + 8;
    const x1 = width - 4 - (endLabels ? nameW + 14 : 0);
    const plotW = x1 - x0;
    // The unit the values are in, above the value axis.
    if (data.unit) {
      wrap(data.unit, width, measure).forEach((one, l) => text(0, y + l * lineH + base, one, "start", "muted"));
      y += wrap(data.unit, width, measure).length * lineH;
    }
    const top = y + lineH;
    const bottom = top + plotH;
    const yOf = (v) => top + ((scale.max - v) / (scale.max - scale.min)) * plotH;
    scale.values.forEach((v) => {
      shapes.push({ t: "line", x1: x0, y1: yOf(v), x2: x1, y2: yOf(v), c: v === 0 ? "axis" : "grid" });
      text(x0 - 6, yOf(v) + fs * 0.35, formatValue(v, data.format, true), "end", "muted");
    });
    const line = data.kind === "line";
    const slotW = line ? (n > 1 ? plotW / (n - 1) : plotW) : plotW / n;
    const xOf = (i) => (line ? (n > 1 ? x0 + i * slotW : x0 + plotW / 2) : x0 + slotW * (i + 0.5));
    // Labels: wrapped under their column; when even a single word is too wide, every k-th label is shown.
    const room = line ? Infinity : slotW - 4;
    const widest = Math.max(...data.labels.map((label) => (line ? measure(label) : Math.max(...label.split(/\s+/).map((word) => measure(word))))));
    const k = Math.max(1, Math.ceil((widest + (line ? fs : 4)) / slotW));
    let labelLines = 1;
    // Several series of columns: each column of the first group is named under it, when the names fit (direct labels).
    let named = 0;
    const groupW = slotW * (many > 1 ? 0.8 : 0.7);
    const colW = groupW / many;
    if (!line && many > 1) {
      const names = data.series.map((one) => wrap(one.name, colW - 2, measure));
      if (names.every((lines) => lines.length <= 3 && lines.every((one) => measure(one) <= colW - 2))) {
        named = Math.max(...names.map((lines) => lines.length));
        names.forEach((lines, s) => lines.forEach((one, l) => text(xOf(0) - groupW / 2 + s * colW + colW / 2, bottom + 4 + l * lineH + base, one, "middle")));
      }
    }
    // A name under the first column or point that reaches into the axis numbers starts below the lowest of them, so they never touch.
    const first = line ? [data.labels[0]] : wrap(data.labels[0], Math.max(room, k * slotW - 4), measure);
    const intoAxis = xOf(0) - Math.max(...first.map((one) => measure(one))) / 2 < x0 - 2;
    const below = Math.max(bottom + 4 + (named ? named * lineH + 6 : 0), intoAxis ? bottom + Math.round(fs * 0.4) + 2 : 0);
    let edge = -Infinity; // the right end of the last label drawn; a label that would touch it is left out
    data.labels.forEach((label, i) => {
      if (i % k) return;
      const lines = line ? [label] : wrap(label, Math.max(room, k * slotW - 4), measure);
      let x = xOf(i);
      let anchor = "middle";
      const w = Math.max(...lines.map((one) => measure(one)));
      let left = x - w / 2;
      if (left < 0) { x = 0; anchor = "start"; left = 0; } else if (x + w / 2 > width) { x = width; anchor = "end"; left = width - w; }
      if (left < edge + fs * 0.5) return;
      edge = left + w;
      labelLines = Math.max(labelLines, lines.length);
      lines.forEach((one, l) => text(x, below + l * lineH + base, one, anchor, "muted"));
    });

    if (line) {
      data.series.forEach((one, s) => {
        const d = one.values.map((v, i) => (v === null ? null : [xOf(i), yOf(v)]));
        shapes.push({ t: "path", d, s, dash: DASHES[s % DASHES.length], w: 2.5 });
        if (n <= 60) d.forEach((point, i) => point && shapes.push({ t: "dot", x: point[0], y: point[1], r: 3, s, i }));
      });
      if (endLabels) {
        // Each name sits level with its line's last point, moved apart so no two touch, with a short line to the point.
        const ends = data.series.map((one, s) => {
          const last = one.values.map((v, i) => [v, i]).filter(([v]) => v !== null).pop();
          return last && { s, x: xOf(last[1]), y: yOf(last[0]), at: yOf(last[0]) };
        }).filter(Boolean).sort((a, b) => a.y - b.y);
        ends.forEach((end, j) => { if (j) end.at = Math.max(end.at, ends[j - 1].at + lineH); });
        const over = ends.length ? ends[ends.length - 1].at - bottom : 0;
        if (over > 0) ends.forEach((end) => { end.at = Math.max(top, end.at - over); });
        ends.forEach((end) => {
          shapes.push({ t: "path", d: [[end.x + 4, end.y], [x1 + 6, end.at]], s: end.s, w: 1 });
          text(x1 + 10, end.at + fs * 0.35, data.series[end.s].name);
        });
      }
    } else {
      const fits = many === 1 && data.series[0].values.every((v, i) => v === null || measure(valueText(data.series[0], i, short)) <= slotW - 2);
      data.series.forEach((one, s) => one.values.forEach((v, i) => {
        if (v === null) return;
        const x = xOf(i) - groupW / 2 + s * colW;
        const a = yOf(Math.max(0, v));
        const b = yOf(Math.min(0, v));
        shapes.push({ t: "rect", x: x + 1, y: a, w: Math.max(1, colW - 2), h: Math.max(1, b - a), s, i });
        const m = one.margins?.[i];
        if (m) bar(shapes, yOf(v + m), yOf(v - m), x + colW / 2, false);
        if (fits) text(x + colW / 2, v < 0 ? b + base + 2 : (m ? yOf(v + m) : a) - 4, valueText(one, i, short), "middle");
      }));
    }
    for (let i = 0; i < n; i += 1) slots.push({ i, label: data.labels[i], x: xOf(i) - slotW / 2, y: top, w: slotW, h: plotH });
    return { width, height: below + labelLines * lineH + 4, shapes, slots, horizontal: false };
  }

  // A margin of error: a line with a short cap at each end.
  function bar(shapes, a, b, at, horizontal) {
    const cap = 4;
    if (horizontal) {
      shapes.push({ t: "line", x1: a, y1: at, x2: b, y2: at, c: "text" });
      shapes.push({ t: "line", x1: a, y1: at - cap, x2: a, y2: at + cap, c: "text" }, { t: "line", x1: b, y1: at - cap, x2: b, y2: at + cap, c: "text" });
    } else {
      shapes.push({ t: "line", x1: at, y1: a, x2: at, y2: b, c: "text" });
      shapes.push({ t: "line", x1: at - cap, y1: a, x2: at + cap, y2: a, c: "text" }, { t: "line", x1: at - cap, y1: b, x2: at + cap, y2: b, c: "text" });
    }
  }

  const exported = { normalize, layout, ticks, wrap, rows, formatValue, summarize, describe };
  if (typeof document === "undefined") return exported;

  // ---- SVG ----------------------------------------------------------------------------------------------------

  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (name, attrs = {}) => {
    const el = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([key, value]) => value !== undefined && value !== "" && el.setAttribute(key, String(value)));
    return el;
  };
  const r1 = (n) => Math.round(n * 10) / 10;
  const pathData = (d) => d.reduce((out, point, i) => (point ? `${out}${i && d[i - 1] ? "L" : "M"}${r1(point[0])} ${r1(point[1])}` : out), "");

  // Colors come from the page, so they follow light, dark and the brand. High contrast mode overrides them in CSS.
  function colorsOf(el) {
    const style = getComputedStyle(el);
    const get = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
    return {
      series: Array.from({ length: SERIES_COLORS }, (_, i) => get(`--app-chart-${i + 1}`, "#0777cf")),
      text: get("--app-text", style.color),
      muted: get("--app-muted", style.color),
      grid: get("--app-border", "#d8dee4"),
      axis: get("--app-muted", style.color),
      surface: get("--app-surface", "#ffffff"),
      font: style.fontFamily,
      size: parseFloat(style.fontSize) || 14,
      letter: parseFloat(style.letterSpacing) || 0,
      word: parseFloat(style.wordSpacing) || 0,
    };
  }


  /** The shapes as SVG elements in `svg`. With `title`, the title is drawn above the chart, for a file that stands alone. */
  function paintSvg(svg, lay, colors, id, title) {
    const head = title ? Math.round(colors.size * 2.2) : 0;
    const pad = title ? 12 : 0;
    const w = lay.width + pad * 2;
    const h = lay.height + head + pad * 2;
    svg.replaceChildren();
    [["viewBox", `0 0 ${r1(w)} ${r1(h)}`], ["width", r1(w)], ["height", r1(h)], ["font-family", colors.font], ["font-size", colors.size]].forEach(([k, v]) => svg.setAttribute(k, v));
    svg.append(svgEl("rect", { class: "marin-chart__bg", width: r1(w), height: r1(h), fill: colors.surface }));
    if (title) {
      const t = svgEl("text", { x: pad, y: pad + colors.size * 1.3, fill: colors.text, "font-weight": 700, "font-size": colors.size * 1.3 });
      t.textContent = title;
      svg.append(t);
    }
    const g = svgEl("g", pad || head ? { transform: `translate(${pad} ${pad + head})` } : {});
    lay.shapes.forEach((shape) => g.append(svgShape(shape, colors, id)));
    svg.append(g);
  }

  function svgShape(shape, colors, id) {
    const color = (s) => colors.series[s % SERIES_COLORS];
    if (shape.t === "rect") {
      const s = shape.s % SERIES_COLORS;
      return svgEl("rect", { class: `marin-chart__mark marin-chart__s${s + 1}`, x: r1(shape.x), y: r1(shape.y), width: r1(shape.w), height: r1(shape.h),
        fill: color(s) });
    }
    if (shape.t === "path") {
      return svgEl("path", { class: `marin-chart__line marin-chart__s${(shape.s % SERIES_COLORS) + 1}`, d: pathData(shape.d), fill: "none", stroke: color(shape.s),
        "stroke-width": shape.w || 2.5, "stroke-dasharray": shape.dash, "stroke-linejoin": "round", "stroke-linecap": "round" });
    }
    if (shape.t === "dot") return svgEl("circle", { class: "marin-chart__mark", cx: r1(shape.x), cy: r1(shape.y), r: shape.r, fill: color(shape.s) });
    if (shape.t === "line") {
      return svgEl("line", { class: `marin-chart__${shape.c}`, x1: r1(shape.x1), y1: r1(shape.y1), x2: r1(shape.x2), y2: r1(shape.y2), stroke: colors[shape.c], "stroke-width": 1 });
    }
    const el = svgEl("text", { class: `marin-chart__${shape.c}-text`, x: r1(shape.x), y: r1(shape.y), "text-anchor": { start: "start", middle: "middle", end: "end" }[shape.a], fill: colors[shape.c] });
    el.textContent = shape.text;
    return el;
  }

  // ---- Picture ------------------------------------------------------------------------------------------------

  /** The chart as a PNG, with the card's background and the title above it, so it explains itself when pasted. */
  function picture(lay, colors, title) {
    const scale = 2;
    const pad = 16;
    const head = title ? Math.round(colors.size * 2.2) : 0;
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil((lay.width + pad * 2) * scale);
    canvas.height = Math.ceil((lay.height + head + pad * 2) * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    ctx.fillStyle = colors.surface;
    ctx.fillRect(0, 0, lay.width + pad * 2, lay.height + head + pad * 2);
    if (title) {
      ctx.font = `700 ${colors.size * 1.3}px ${colors.font}`;
      ctx.fillStyle = colors.text;
      ctx.fillText(title, pad, pad + colors.size * 1.3);
    }
    ctx.translate(pad, pad + head);
    ctx.font = `${colors.size}px ${colors.font}`;
    lay.shapes.forEach((shape) => {
      if (shape.t === "rect") {
        const s = shape.s % SERIES_COLORS;
        ctx.fillStyle = colors.series[s];
        ctx.fillRect(shape.x, shape.y, shape.w, shape.h);
      } else if (shape.t === "path" || shape.t === "line") {
        ctx.strokeStyle = shape.t === "path" ? colors.series[shape.s % SERIES_COLORS] : colors[shape.c];
        ctx.lineWidth = shape.t === "path" ? shape.w || 2.5 : 1;
        ctx.setLineDash(shape.dash ? shape.dash.split(" ").map(Number) : []);
        ctx.beginPath();
        const d = shape.t === "path" ? shape.d : [[shape.x1, shape.y1], [shape.x2, shape.y2]];
        d.forEach((point, i) => point && (i && d[i - 1] ? ctx.lineTo(...point) : ctx.moveTo(...point)));
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (shape.t === "dot") {
        ctx.fillStyle = colors.series[shape.s % SERIES_COLORS];
        ctx.beginPath();
        ctx.arc(shape.x, shape.y, shape.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = colors[shape.c];
        ctx.textAlign = shape.a === "middle" ? "center" : shape.a;
        ctx.fillText(shape.text, shape.x, shape.y);
      }
    });
    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  }

  // ---- The chart on the page ----------------------------------------------------------------------------------

  let chartCount = 0;
  const make = (tag, className, attrs = {}) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
    return el;
  };

  function create(host) {
    chartCount += 1;
    const id = `marin-chart-${chartCount}`;
    const box = make("div", "marin-chart");
    const plot = make("div", "marin-chart__plot", { "data-no-copy": "" });
    const svg = svgEl("svg", { role: "img", focusable: "false", "aria-describedby": `${id}-summary` });
    const readout = make("div", "marin-chart__readout", { "aria-hidden": "true" });
    readout.hidden = true;
    const note = make("p", "marin-chart__note app-help-text");
    note.hidden = true;
    const empty = make("p", "marin-chart__empty app-help-text", { role: "status" });
    empty.hidden = true;
    // The result, as words anyone can read, under the title.
    const sentence = make("p", "marin-chart__summary", { id: `${id}-summary` });
    // The numbers, in a table anyone can open and sort; it opens for printing.
    const tableBox = make("details", "marin-chart__data", { "data-no-copy": "" });
    const tableTitle = make("summary");
    tableTitle.textContent = "Data table";
    const tableWrap = make("div", "app-table-wrap");
    tableBox.append(tableTitle, tableWrap);
    const live = make("div", "visually-hidden", { role: "status", "aria-live": "polite", "data-no-copy": "" });
    const em = make("span", "marin-chart__em", { "aria-hidden": "true" });
    em.textContent = "M M";
    plot.append(svg, readout);
    box.append(sentence, empty, plot, note, tableBox, live, em);
    host.replaceChildren(box);

    const state = { data: null, lay: null, colors: null, active: -1, width: 0, size: 0, spec: null };
    const ctl = {
      element: box,
      get data() { return state.data; },
      update(spec) { state.spec = spec; state.data = normalize(spec); state.width = 0; render(); return ctl; },
      rows: () => rows(state.data),
      picture: () => (state.lay ? picture(state.lay, state.colors, state.data.title) : Promise.resolve(null)),
      svgText() {
        if (!state.lay) return "";
        const out = svgEl("svg", { xmlns: NS });
        paintSvg(out, state.lay, state.colors, `${id}-file`, state.data.title);
        return new XMLSerializer().serializeToString(out);
      },
      redraw: () => { state.width = 0; render(); },
      destroy() { observer?.disconnect(); media.forEach((m) => m.removeEventListener("change", ctl.redraw)); host.marinChart = null; box.remove(); },
    };

    function render() {
      const data = state.data;
      empty.hidden = Boolean(data);
      plot.hidden = !data;
      empty.textContent = data ? "" : state.spec?.emptyText || "Nothing to show yet.";
      sentence.hidden = !data;
      sentence.textContent = data ? data.summary : "";
      tableBox.hidden = !data?.table;
      if (!data) { tableWrap.replaceChildren(); state.lay = null; return; }
      const width = Math.floor(plot.clientWidth);
      const size = em.getBoundingClientRect().width;
      if (!width) return; // Hidden: drawn when it is shown.
      if (width === state.width && size === state.size && state.lay) return;
      state.width = width;
      state.size = size;
      const colors = colorsOf(plot);
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.font = `${colors.size}px ${colors.font}`;
      // The page's letter and word spacing (a reader's own, as WCAG 1.4.12 allows) widen the words the SVG draws.
      const measure = (text) => ctx.measureText(text).width + colors.letter * String(text).length + colors.word * (String(text).split(" ").length - 1);
      state.colors = colors;
      state.lay = layout(data, { width, fontSize: colors.size, measure });
      paintSvg(svg, state.lay, colors, id);
      svg.setAttribute("aria-label", data.title || "Chart");
      note.hidden = data.shown === data.total;
      note.textContent = `Showing the first ${data.shown} of ${data.total}.`;
      plot.tabIndex = 0;
      plot.setAttribute("role", "group");
      plot.setAttribute("aria-label", `${data.title || "Chart"}. Use the arrow keys to read each value.`);
      hide();
      fillTable(data);
      // The first drawing tells the page, so the chart's Copy and Download buttons offer its picture and data.
      if (!state.told) {
        state.told = true;
        box.dispatchEvent(new CustomEvent("marin-chart-drawn", { bubbles: true }));
      }
    }

    // Each column sorts with the shell's table sort: the rows carry the raw values, so amounts sort as numbers.
    function fillTable(data) {
      if (!data.table) { tableWrap.replaceChildren(); return; }
      const table = make("table");
      const caption = make("caption", "visually-hidden");
      caption.textContent = [data.title || "Chart data", data.unit].filter(Boolean).join(", ");
      const head = make("tr");
      [data.axis, ...data.series.map((one) => one.name)].forEach((name, j) => {
        const th = make("th", "", { scope: "col", "aria-sort": "none" });
        const button = make("button", "sort-button", { type: "button", "data-sort-key": `c${j}` });
        if (!j && data.kind === "line") button.dataset.sortType = "date";
        button.textContent = name;
        th.append(button);
        head.append(th);
      });
      const thead = make("thead");
      thead.append(head);
      const tbody = make("tbody");
      data.labels.forEach((label, i) => {
        const tr = make("tr");
        // A line's labels are in time order, so its first column sorts by place, not by the words.
        tr.setAttribute("data-sort-c0", data.kind === "line" ? String(i) : label);
        const th = make("th", "", { scope: "row" });
        th.textContent = label;
        tr.append(th);
        data.series.forEach((one, j) => {
          tr.setAttribute(`data-sort-c${j + 1}`, one.values[i] === null ? "" : String(one.values[i]));
          const td = make("td");
          td.textContent = valueWords(data, one, i);
          tr.append(td);
        });
        tbody.append(tr);
      });
      table.append(caption, thead, tbody);
      tableWrap.replaceChildren(table);
      window.marinSortTable?.(table);
    }

    // The readout: one tab stop; arrow keys, a pointer or a tap pick a label; Escape closes it.
    function show(i) {
      const data = state.data;
      const slot = state.lay?.slots[i];
      if (!slot) return;
      state.active = i;
      const { position, lines } = describe(data, i);
      const title = make("strong");
      title.textContent = slot.label;
      const where = make("span", "marin-chart__position");
      where.textContent = position;
      readout.replaceChildren(title, where, ...lines.map((words) => { const p = make("span"); p.textContent = words; return p; }));
      readout.hidden = false;
      const w = readout.offsetWidth;
      const h = readout.offsetHeight;
      const middle = slot.x + slot.w / 2;
      let left = state.lay.horizontal ? plot.clientWidth - w : middle + 12 + w <= plot.clientWidth ? middle + 12 : middle - 12 - w;
      let top = state.lay.horizontal ? slot.y + slot.h + 4 : slot.y;
      left = Math.max(0, Math.min(left, plot.clientWidth - w));
      top = Math.max(0, Math.min(top, plot.clientHeight - h));
      readout.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
      live.textContent = `${slot.label}, ${position}. ${lines.join(". ")}.`;
      svg.querySelectorAll(".marin-chart__guide").forEach((g) => g.remove());
      const guide = svgEl("rect", { class: "marin-chart__guide", x: r1(slot.x), y: r1(slot.y), width: r1(slot.w), height: r1(slot.h), fill: "none", stroke: state.colors.text, "stroke-width": 2, "stroke-dasharray": "3 3" });
      svg.append(guide);
      document.addEventListener("keydown", escape);
    }
    function hide() {
      state.active = -1;
      readout.hidden = true;
      svg.querySelectorAll(".marin-chart__guide").forEach((g) => g.remove());
      document.removeEventListener("keydown", escape);
    }
    function escape(event) {
      if (event.key !== "Escape" || readout.hidden) return;
      event.stopPropagation();
      hide();
    }
    plot.addEventListener("keydown", (event) => {
      if (!state.lay) return;
      const last = state.lay.slots.length - 1;
      const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      let next = null;
      if (event.key in keys) next = state.active < 0 ? 0 : Math.min(last, Math.max(0, state.active + keys[event.key]));
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = last;
      else if (event.key === "Escape" && !readout.hidden) { event.preventDefault(); event.stopPropagation(); hide(); return; }
      if (next === null) return;
      event.preventDefault();
      show(next);
    });
    plot.addEventListener("focusout", (event) => { if (!plot.contains(event.relatedTarget)) hide(); });
    const pick = (event) => {
      if (!state.lay || event.target.closest?.(".marin-chart__readout")) return;
      const rect = svg.getBoundingClientRect();
      const scaleX = state.lay.width / rect.width || 1;
      const px = (event.clientX - rect.left) * scaleX;
      const py = (event.clientY - rect.top) * scaleX;
      const hit = state.lay.slots.find((slot) => (state.lay.horizontal ? py >= slot.y && py < slot.y + slot.h : px >= slot.x && px < slot.x + slot.w));
      if (hit && hit.i !== state.active) show(hit.i);
    };
    plot.addEventListener("pointermove", pick);
    plot.addEventListener("pointerdown", pick);
    plot.addEventListener("pointerleave", () => { if (document.activeElement !== plot) hide(); });

    // Drawn again when its width, the text size or the color scheme changes.
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => requestAnimationFrame(render)) : null;
    observer?.observe(plot);
    observer?.observe(em);
    const media = ["(prefers-color-scheme: dark)", "(forced-colors: active)"].map((query) => window.matchMedia(query));
    media.forEach((m) => m.addEventListener("change", ctl.redraw));
    box.marinChart = ctl;
    host.marinChart = ctl;
    return ctl;
  }

  // Printing shows every chart's numbers: closed tables open for the print and close again after.
  window.addEventListener("beforeprint", () => document.querySelectorAll("details.marin-chart__data:not([open]):not([hidden])").forEach((details) => {
    details.open = true;
    details.dataset.printOpened = "";
  }));
  window.addEventListener("afterprint", () => document.querySelectorAll("details.marin-chart__data[data-print-opened]").forEach((details) => {
    details.open = false;
    delete details.dataset.printOpened;
  }));

  /** Draw `spec` in `element`; calling it again with new data redraws the same chart. Returns the chart. */
  function marinChart(element, spec) {
    const ctl = element.marinChart && element.contains(element.marinChart.element) ? element.marinChart : create(element);
    return ctl.update(spec);
  }

  return { marinChart, marinCharts: exported };
});
