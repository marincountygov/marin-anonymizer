// The MarinOS card. One function draws every card in every app, from plain data, and decides which parts show. No DOM access,
// so it runs in the browser (window.marinCard, window.marinCards) and in an app's Node build (require("./vendor/marinos/card.js")).
// What a card may hold is schemas/card.schema.json. The rules are "Cards" in docs/components.md.
//
//   marinCard({ id: "0012", name: "Accountant I", href: "?job=0012", detail: "Class code 0012", figures: [["Yearly pay", "$78,000"]] })
//   marinCards(records, { compare: true })     every card of a list: the list decides about icons and Compare
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else Object.assign(root, factory());
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // One Lucide icon for each kind of thing, the same in every app.
  const KINDS = {
    document: { lucide: "file-text", markup: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>' },
    event: { lucide: "calendar", markup: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>' },
    organization: { lucide: "building-2", markup: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>' },
    person: { lucide: "user-round", markup: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>' },
    place: { lucide: "map-pin", markup: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>' },
    program: { lucide: "layers", markup: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>' }
  };
  const SHAPES = /^(?:<(?:path|circle|rect|line|polyline|polygon|ellipse)(?:\s+[a-z0-9]+="[^"<>]*")*\s*\/>)+$/;

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  // An address in this app or on the web; anything else (javascript:) is left out, and the name is plain text.
  const address = (href) => {
    const value = String(href ?? "").trim();
    return value && (!/^[a-z][a-z0-9+.-]*:/i.test(value) || /^https?:/i.test(value)) ? value : "";
  };
  const shapesOf = (record) => {
    const markup = record.icon ? record.icon.markup : KINDS[record.kind] && KINDS[record.kind].markup;
    return markup && SHAPES.test(markup) ? markup : "";
  };

  // A drawing that is not on Lucide's 24 by 24 grid (an app's own icon) says so.
  const viewBoxOf = (record) => {
    const box = record.icon && record.icon.viewBox;
    return /^0 0 \d+ \d+$/.test(box || "") ? box : "0 0 24 24";
  };

  /** The HTML of one card. `options`: tag ("li"), level (3, the heading level of the name), icon (false), compare (false),
   * actions (true; a home page's cards have none). */
  function marinCard(record, options = {}) {
    const { tag = "li", level = 3, icon = false, compare = false, actions = true } = options;
    const href = address(record.href);
    const name = esc(record.name);
    const parts = [];
    const shapes = icon ? shapesOf(record) : "";
    if (shapes) parts.push(`<span class="app-card__icon" aria-hidden="true"><svg viewBox="${viewBoxOf(record)}">${shapes}</svg></span>`);
    // A logo. It says nothing the name does not, so it has no words of its own.
    const image = address(record.image);
    if (image) parts.push(`<img class="app-card__image" src="${esc(image)}" alt="" loading="lazy">`);
    const status = record.status && record.status.label
      ? `<span class="app-status"${record.status.kind ? ` data-status="${esc(record.status.kind)}"` : ""}>${esc(record.status.label)}</span>` : "";
    parts.push(`<div class="app-card__head"><h${level} class="app-card__title">${href ? `<a href="${esc(href)}">${name}</a>` : name}</h${level}>${status}</div>`);
    const date = record.date
      ? `<time datetime="${esc(record.date.datetime)}"${record.date.title ? ` title="${esc(record.date.title)}"` : ""}>${esc(record.date.text)}</time>` : "";
    const detail = [date, record.detail ? esc(record.detail) : ""].filter(Boolean).join(" — ");
    if (detail) parts.push(`<p class="app-card__detail">${detail}</p>`);
    // A description or figures, never both.
    const figures = record.text ? [] : (record.figures || []).slice(0, 2);
    if (record.text) parts.push(`<p class="app-card__text">${esc(record.text)}</p>`);
    if (figures.length) parts.push(`<dl class="app-card__figures">${figures.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>`);
    if (actions) {
      // A button shows only when it has something to act on.
      const shown = [compare && "compare", record.text && "copy", record.file && "download", href && "share"].filter(Boolean);
      if (shown.length) {
        parts.push(`<marin-actions context="card" actions="${shown.join(" ")}" item="${name}"${href ? ` url="${esc(href)}"` : ""}${record.file ? ` file="${esc(address(record.file))}"` : ""}></marin-actions>`);
      }
    }
    // Only for a list whose cards are picked out and given a choice (clipping a story in Marin Mentions).
    if (record.choice) {
      const id = esc(`card-choice-${record.id}`);
      parts.push(`<div class="app-card__choice"${record.choice.hidden ? " hidden" : ""}><label for="${id}">${esc(record.choice.label)}</label>`
        + `<span class="visually-hidden" id="${id}-for">for: ${name}</span><select id="${id}" data-card-choice="${esc(record.id)}" aria-describedby="${id}-for">`
        + (record.choice.options || []).map((o) => `<option value="${esc(o.value)}"${o.selected ? " selected" : ""}>${esc(o.label)}</option>`).join("") + "</select></div>");
    }
    const select = record.select
      ? `<label class="app-card__select"><input type="checkbox" data-card-select="${esc(record.id)}" aria-label="${esc(record.select.label)}: ${name}"${record.select.checked ? " checked" : ""}></label>` : "";
    // What <marin-sort> sorts a list by: { name: "Bayside", value: 100, date: "2026-12-08" }.
    const sort = Object.entries(record.sort || {}).map(([key, value]) => (/^[a-z][a-z-]*$/.test(key) ? ` data-sort-${key}="${esc(value)}"` : "")).join("");
    return `<${tag} class="app-card" data-card="${esc(record.id)}"${sort}>${select}<div class="app-card__body">${parts.join("")}</div></${tag}>`;
  }

  /** The HTML of every card in a list. Icons show when every record has one and the records are of more than one kind; `icons: true`
   * shows them for cards that are ways into a section, and `icons: false` never does. Compare needs two records. */
  function marinCards(records, options = {}) {
    const { icons, compare, ...rest } = options;
    const all = records.length > 0 && records.every((record) => shapesOf(record));
    const mixed = new Set(records.map((record) => record.kind)).size > 1;
    const icon = all && icons !== false && (icons === true || mixed);
    return records.map((record) => marinCard(record, { ...rest, icon, compare: Boolean(compare) && records.length > 1 })).join("");
  }

  return { marinCard, marinCards };
});
