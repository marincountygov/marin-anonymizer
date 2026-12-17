(() => {
  "use strict";

  if (window.MarinAppShell?.version) {
    console.warn(`Marin App Shell ${window.MarinAppShell.version} is already loaded.`);
    return;
  }

  const SHELL_VERSION = "3.17.0";
  const MARIN_UI_VERSION = "2.6.1";
  // The one MarinOS address written here: the catalog. Every other MarinOS address comes from it, by id, so a site can live on
  // any domain and move by changing its catalog entry. MARINOS_SITES is the catalog's ids, names and addresses as they were
  // when this shell was built (src/sites.json, from marin-os/catalog.json by scripts/sync-sites.py), so a page has them
  // the moment it loads; the live catalog replaces them once the MarinOS menu loads it (applyLiveSites).
  const CATALOG_URL = "https://marincountygov.github.io/marin-os/catalog.json"; // audit-hosts: allow (the one written address; sync-sites.py checks it)
  const MARINOS_SITES = Object.freeze([{"id":"marin-magic","name":"Marin Magic","url":"https://marincountygov.github.io/marin-magic/"},{"id":"marin-docs","name":"Marin Docs","url":"https://marincountygov.github.io/marin-docs/"},{"id":"marin-mentions","name":"Marin Mentions","url":"https://marincountygov.github.io/marin-mentions/"},{"id":"marin-learn","name":"Marin Learn","url":"https://marincountygov.github.io/marin-learn/"},{"id":"marin-meeting-meter","name":"Meeting Meter","url":"https://marincountygov.github.io/marin-meeting-meter/"},{"id":"marin-anonymizer","name":"Marin Anonymizer","url":"https://marincountygov.github.io/marin-anonymizer/"},{"id":"marin-zipper","name":"Marin Zipper","url":"https://marincountygov.github.io/marin-zipper/"},{"id":"marin-csv","name":"Marin CSV","url":"https://marincountygov.github.io/marin-csv/"},{"id":"marin-chat","name":"Marin Chat","url":"https://marincountygov.github.io/marin-chat/"},{"id":"marin-budget","name":"Marin Budget","url":"https://marincountygov.github.io/marin-budget/"},{"id":"marin-pulse","name":"Marin Pulse","url":"https://marincountygov.github.io/marin-pulse/"},{"id":"marin-software","name":"Marin Software","url":"https://marincountygov.github.io/marin-software/"},{"id":"marin-jobs","name":"Marin Jobs","url":"https://marincountygov.github.io/marin-jobs/"},{"id":"marin-census","name":"Marin Census","url":"https://marincountygov.github.io/marin-census/"},{"id":"marin-os","name":"MarinOS","url":"https://marincountygov.github.io/marin-os/","unlisted":true},{"id":"marin-data","name":"Marin Data","url":"https://marincountygov.github.io/marin-data/","unlisted":true},{"id":"marin-emergency","name":"Marin Emergency","url":"https://marincountygov.github.io/marin-emergency/","unlisted":true},{"id":"marin-qr","name":"Marin QR","url":"https://marincountygov.github.io/marin-qr/","unlisted":true},{"id":"marin-links","name":"Marin Links","url":"https://marincountygov.github.io/marin-links/","unlisted":true},{"id":"marin-brand","name":"Marin Brand Center","url":"https://marincountygov.github.io/marin-brand/","unlisted":true}]);
  const marinosSites = new Map(MARINOS_SITES.map((site) => [site.id, site.url]));
  /** A MarinOS site's address by catalog id ("marin-os", "marin-data", an app's repo name), or "" when the catalog has none. */
  const marinosSite = (id) => marinosSites.get(id) || "";
  const MARINOS_URL = marinosSite("marin-os");
  const MARINOS_STATUS_URL = `${MARINOS_URL}#status`;
  // The data address: where the weekly MarinOS Tech and Lighthouse files are published (marin-data's data branch,
  // deployed with its main), under the marin-data catalog entry. On your machine, marin-data's own server holds
  // a copy: bash scripts/get-data.sh there, then python3 -m http.server 8050. App code reads it as window.marinDataUrl.
  const DATA_URL = ["localhost", "127.0.0.1"].includes(window.location.hostname)
    ? "http://localhost:8050/data/"
    : `${marinosSite("marin-data")}data/`;
  window.marinDataUrl = DATA_URL;
  // App code reads another site's address by catalog id: window.marinSite("marin-brand"). It follows the live catalog
  // once the MarinOS menu loads it, so read it when it is needed, not once at load. "" when the catalog has no such id.
  window.marinSite = (id) => marinosSite(String(id || ""));
  // A link to another MarinOS site in a page: <a href="../marin-anonymizer/" data-marin-site="marin-anonymizer">.
  // The href is a relative fallback; the shell points it at the site's catalog address, keeping whatever follows the
  // site's folder ("../../marin-pulse/programs/x.html" becomes the Pulse address plus "programs/x.html").
  function marinSiteLinks(root = document) {
    root.querySelectorAll("a[data-marin-site]").forEach((link) => {
      const id = link.dataset.marinSite;
      const base = marinosSite(id);
      if (!base) return;
      const raw = link.getAttribute("href") || "";
      const at = raw.indexOf(`${id}/`);
      link.href = base + (at >= 0 && !/^[a-z]+:/i.test(raw) ? raw.slice(at + id.length + 1) : "");
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => marinSiteLinks());
  else marinSiteLinks();
  window.marinSiteLinks = marinSiteLinks;
  // The folder this file was loaded from. Files that ship beside it in vendor/marinos/ (marincharts.js) are loaded from there.
  const SHELL_BASE = (() => {
    const src = document.currentScript?.src || document.querySelector('script[src*="marinos.js"]')?.src;
    try { return src ? new URL(".", src).href : ""; } catch { return ""; }
  })();
  // Google Lighthouse accessibility results for every MarinOS app, written by marin-data's
  // scripts/marinos/lighthouse.js. One shared file, keyed by catalog id.
  const LIGHTHOUSE_URL = `${DATA_URL}lighthouse/lighthouse.json`;
  // Languages, dependencies, bundled components and declared AI use for every MarinOS app, written by
  // marin-data's scripts/marinos/tech.js. An SBOM's path in it is relative to the data address.
  const TECH_URL = `${DATA_URL}tech/tech.json`;
  const WCAG_URL = "https://www.w3.org/TR/WCAG22/";
  const FEEDBACK_URL = "https://form.asana.com/?k=qVUT83d5DBmlDiIyi-WAyQ&d=23133298259496";
  const SECURITY_STANDARD_URL =
    "https://github.com/marincountygov/marin-digital-standards/blob/main/security/standard.md";

  const STANDARD_LINKS = Object.freeze({
    about: "About",
    security: "Security",
    accessibility: "Accessibility",
    tech: "Tech",
    updates: "Updates",
  });
  const MARINOS_STATUS_LABELS = Object.freeze({ alpha: "Alpha", beta: "Beta", live: "Live" });

  // Generated from the hash-locked vendor/icons/lucide/*.svg at build time.
  const LUCIDE_ICONS = Object.freeze({"arrow-down": "<path d=\"M12 5v14\"/><path d=\"m19 12-7 7-7-7\"/>", "arrow-down-a-z": "<path d=\"m3 16 4 4 4-4\"/><path d=\"M7 20V4\"/><path d=\"M20 8h-5\"/><path d=\"M15 10V6.5a2.5 2.5 0 0 1 5 0V10\"/><path d=\"M15 14h5l-5 6h5\"/>", "arrow-down-wide-narrow": "<path d=\"m3 16 4 4 4-4\"/><path d=\"M7 20V4\"/><path d=\"M11 4h10\"/><path d=\"M11 8h7\"/><path d=\"M11 12h4\"/>", "arrow-down-z-a": "<path d=\"m3 16 4 4 4-4\"/><path d=\"M7 4v16\"/><path d=\"M15 4h5l-5 6h5\"/><path d=\"M15 20v-3.5a2.5 2.5 0 0 1 5 0V20\"/><path d=\"M20 18h-5\"/>", "arrow-left": "<path d=\"m12 19-7-7 7-7\"/><path d=\"M19 12H5\"/>", "arrow-right": "<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>", "arrow-up": "<path d=\"m5 12 7-7 7 7\"/><path d=\"M12 19V5\"/>", "arrow-up-narrow-wide": "<path d=\"m3 8 4-4 4 4\"/><path d=\"M7 4v16\"/><path d=\"M11 12h4\"/><path d=\"M11 16h7\"/><path d=\"M11 20h10\"/>", "bookmark": "<path d=\"M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z\"/>", "calendar-arrow-down": "<path d=\"m15 18 3 3v-6\"/><path d=\"M16 2v3\"/><path d=\"m18 21 3-3\"/><path d=\"M21 12.343V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7.37\"/><path d=\"M3 9h18\"/><path d=\"M8 2v3\"/>", "calendar-arrow-up": "<path d=\"m15 18 3-3 3 3\"/><path d=\"M16 2v3\"/><path d=\"M18 21v-6\"/><path d=\"M21 12.343V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7\"/><path d=\"M3 9h18\"/><path d=\"M8 2v3\"/>", "calendar-plus": "<path d=\"M16 18h6\"/><path d=\"M16 2v3\"/><path d=\"M19 15v6\"/><path d=\"M21 11.5V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8.3\"/><path d=\"M3 9h18\"/><path d=\"M8 2v3\"/>", "check": "<path d=\"M20 6 9 17l-5-5\"/>", "chevron-down": "<path d=\"m6 9 6 6 6-6\"/>", "chevron-left": "<path d=\"m15 18-6-6 6-6\"/>", "chevron-right": "<path d=\"m9 18 6-6-6-6\"/>", "chevrons-left": "<path d=\"m11 17-5-5 5-5\"/><path d=\"m18 17-5-5 5-5\"/>", "chevrons-right": "<path d=\"m6 17 5-5-5-5\"/><path d=\"m13 17 5-5-5-5\"/>", "circle-alert": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\"/><line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\"/>", "clock": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/>", "compass": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z\"/>", "copy": "<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>", "download": "<path d=\"M12 15V3\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/>", "ellipsis": "<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>", "external-link": "<path d=\"M15 3h6v6\"/><path d=\"M10 14 21 3\"/><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>", "eye": "<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>", "eye-off": "<path d=\"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49\"/><path d=\"M14.084 14.158a3 3 0 0 1-4.242-4.242\"/><path d=\"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143\"/><path d=\"m2 2 20 20\"/>", "file-archive": "<path d=\"M13.659 22H18a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v11.5\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M8 12v-1\"/><path d=\"M8 18v-2\"/><path d=\"M8 7V6\"/><circle cx=\"8\" cy=\"20\" r=\"2\"/>", "file-braces": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 12a1 1 0 0 0-1 1v1a1 1 0 0 1-1 1 1 1 0 0 1 1 1v1a1 1 0 0 0 1 1\"/><path d=\"M14 18a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1 1 1 0 0 1-1-1v-1a1 1 0 0 0-1-1\"/>", "file-code": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 12.5 8 15l2 2.5\"/><path d=\"m14 12.5 2 2.5-2 2.5\"/>", "file-image": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><circle cx=\"10\" cy=\"12\" r=\"2\"/><path d=\"m20 17-1.296-1.296a2.41 2.41 0 0 0-3.408 0L9 22\"/>", "file-spreadsheet": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M8 13h2\"/><path d=\"M14 13h2\"/><path d=\"M8 17h2\"/><path d=\"M14 17h2\"/>", "file-text": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/>", "folder-open": "<path d=\"m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2\"/>", "funnel": "<path d=\"M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z\"/>", "grip-vertical": "<circle cx=\"9\" cy=\"12\" r=\"1\"/><circle cx=\"9\" cy=\"5\" r=\"1\"/><circle cx=\"9\" cy=\"19\" r=\"1\"/><circle cx=\"15\" cy=\"12\" r=\"1\"/><circle cx=\"15\" cy=\"5\" r=\"1\"/><circle cx=\"15\" cy=\"19\" r=\"1\"/>", "image": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/>", "layout-grid": "<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/>", "link": "<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/><path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>", "list-ordered": "<path d=\"M11 5h10\"/><path d=\"M11 12h10\"/><path d=\"M11 19h10\"/><path d=\"M4 4h1v5\"/><path d=\"M4 9h2\"/><path d=\"M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02\"/>", "mail": "<path d=\"m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7\"/><rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\"/>", "map-pin": "<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/>", "maximize": "<path d=\"M8 3H5a2 2 0 0 0-2 2v3\"/><path d=\"M21 8V5a2 2 0 0 0-2-2h-3\"/><path d=\"M3 16v3a2 2 0 0 0 2 2h3\"/><path d=\"M16 21h3a2 2 0 0 0 2-2v-3\"/>", "message-square": "<path d=\"M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z\"/>", "minimize": "<path d=\"M8 3v3a2 2 0 0 1-2 2H3\"/><path d=\"M21 8h-3a2 2 0 0 1-2-2V3\"/><path d=\"M3 16h3a2 2 0 0 1 2 2v3\"/><path d=\"M16 21v-3a2 2 0 0 1 2-2h3\"/>", "monitor": "<rect width=\"20\" height=\"14\" x=\"2\" y=\"3\" rx=\"2\"/><line x1=\"8\" x2=\"16\" y1=\"21\" y2=\"21\"/><line x1=\"12\" x2=\"12\" y1=\"17\" y2=\"21\"/>", "panel-left-open": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M9 3v18\"/><path d=\"m14 9 3 3-3 3\"/>", "panel-right-open": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M15 3v18\"/><path d=\"m10 15-3-3 3-3\"/>", "pencil": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/><path d=\"m15 5 4 4\"/>", "phone": "<path d=\"M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384\"/>", "plus": "<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>", "presentation": "<path d=\"M2 3h20\"/><path d=\"M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3\"/><path d=\"m7 21 5-5 5 5\"/>", "printer": "<path d=\"M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2\"/><path d=\"M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6\"/><rect x=\"6\" y=\"14\" width=\"12\" height=\"8\" rx=\"1\"/>", "redo-2": "<path d=\"m15 14 5-5-5-5\"/><path d=\"M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13\"/>", "refresh-cw": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>", "rotate-ccw": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>", "rss": "<path d=\"M4 11a9 9 0 0 1 9 9\"/><path d=\"M4 4a16 16 0 0 1 16 16\"/><circle cx=\"5\" cy=\"19\" r=\"1\"/>", "scale": "<path d=\"M12 3v18\"/><path d=\"m19 8 3 8a5 5 0 0 1-6 0zV7\"/><path d=\"M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1\"/><path d=\"m5 8 3 8a5 5 0 0 1-6 0zV7\"/><path d=\"M7 21h10\"/>", "search": "<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>", "settings": "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>", "share": "<path d=\"M12 2v13\"/><path d=\"m16 6-4-4-4 4\"/><path d=\"M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8\"/>", "share-2": "<circle cx=\"18\" cy=\"5\" r=\"3\"/><circle cx=\"6\" cy=\"12\" r=\"3\"/><circle cx=\"18\" cy=\"19\" r=\"3\"/><line x1=\"8.59\" x2=\"15.42\" y1=\"13.51\" y2=\"17.49\"/><line x1=\"15.41\" x2=\"8.59\" y1=\"6.51\" y2=\"10.49\"/>", "signpost": "<path d=\"M12 13v8\"/><path d=\"M12 3v3\"/><path d=\"M2.354 10.354a1.207 1.207 0 0 1 0-1.708l2.06-2.06A2 2 0 0 1 5.828 6h12.344a2 2 0 0 1 1.414.586l2.06 2.06a1.207 1.207 0 0 1 0 1.708l-2.06 2.06a2 2 0 0 1-1.414.586H5.828a2 2 0 0 1-1.414-.586z\"/>", "smartphone": "<rect x=\"6\" y=\"2\" width=\"12\" height=\"20\" rx=\"2\" ry=\"2\"/><path d=\"M12 18h.01\"/>", "sticky-note": "<path d=\"M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z\"/><path d=\"M15 3v5a1 1 0 0 0 1 1h5\"/>", "trash": "<path d=\"M10 11v6\"/><path d=\"M14 11v6\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M3 6h18\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/>", "undo-2": "<path d=\"M9 14 4 9l5-5\"/><path d=\"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11\"/>", "upload": "<path d=\"M12 3v12\"/><path d=\"m17 8-5-5-5 5\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/>", "x": "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>"});
  const LUCIDE_ATTRIBUTES = Object.freeze({
    viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round",
  });

  function componentWarning(element, message) {
    console.warn(`[Marin App Shell ${SHELL_VERSION}] <${element.localName}>: ${message}`, element);
  }

  function normalizedAttribute(element, name, fallback = "") {
    const value = element.getAttribute(name)?.trim();
    return value || fallback;
  }

  // The one wording for any "still loading" message: "Loading {app name}…". Apps and the
  // shell's own sections use the same text, so a visitor sees the same message everywhere.
  function loadingMessage() {
    const info = document.querySelector("marin-app-info");
    const name = (info && normalizedAttribute(info, "app-name")) ||
      (document.querySelector(".app-title__link")?.textContent || "").trim() || "this application";
    return `Loading ${name}\u2026`;
  }

  function parseTokenList(value, fallback) {
    const source = typeof value === "string" && value.trim() ? value : fallback;
    return source
      .split(/[\s,]+/)
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
  }

  function cloneTemplate(element, selector) {
    const template = element.querySelector(selector);
    return template instanceof HTMLTemplateElement ? template.content.cloneNode(true) : null;
  }

  function defaultIconStrokeWidth(svg) {
    // Legacy app identity artwork uses 48x48 coordinates; Lucide uses 24x24.
    // Only the known 48x48 compatibility case gets a different default.
    // Read the attribute, not rendered geometry (no layout measurement).
    const parts = (svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/);
    const svgNumber = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
    const valid = parts.length === 4 && parts.every(
      (part) => svgNumber.test(part) && Number.isFinite(Number(part))
    );
    return valid && Number(parts[2]) === 48 && Number(parts[3]) === 48
      ? "4"
      : LUCIDE_ATTRIBUTES["stroke-width"];
  }

  function addLucideDefaults(svg) {
    // Backward compatibility for 1.0.x icon templates that relied on shell CSS.
    // Do not rewrite consumer geometry or silently replace its identity icon.
    Object.entries(LUCIDE_ATTRIBUTES).forEach(([name, value]) => {
      if (name !== "stroke-width" && !svg.hasAttribute(name)) svg.setAttribute(name, value);
    });
    // An explicit width is app-owned, even when it differs from our default.
    if (!svg.hasAttribute("stroke-width")) {
      svg.setAttribute("stroke-width", defaultIconStrokeWidth(svg));
    }
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    return svg;
  }

  function createLucideIcon(name, className = "") {
    const markup = LUCIDE_ICONS[name];
    if (!markup) throw new Error(`Unknown bundled Lucide icon: ${name}`);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    addLucideDefaults(svg);
    // Only immutable, build-validated local SVG children enter this sink.
    svg.innerHTML = markup;
    if (className) svg.setAttribute("class", className);
    return svg;
  }

  function lucideMarkup(name, className = "") {
    return createLucideIcon(name, className).outerHTML;
  }

  const SAFE_SVG_ELEMENTS = new Set(["circle", "ellipse", "line", "path", "polygon", "polyline", "rect"]);
  const SAFE_SVG_ATTRIBUTES = new Set([
    "cx",
    "cy",
    "d",
    "fill",
    "height",
    "points",
    "r",
    "rx",
    "ry",
    "stroke",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-width",
    "transform",
    "width",
    "x",
    "x1",
    "x2",
    "y",
    "y1",
    "y2",
  ]);

  function safeLinkUrl(value) {
    try {
      const url = new URL(String(value), window.location.href);
      return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }

  function createCatalogSvg(iconData) {
    if (!iconData || typeof iconData.markup !== "string" || typeof iconData.viewBox !== "string") return null;
    if (!/^[0-9+.,\s-]+$/.test(iconData.viewBox)) return null;

    const parser = new DOMParser();
    const parsed = parser.parseFromString(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${iconData.viewBox}">${iconData.markup}</svg>`,
      "image/svg+xml"
    );
    if (parsed.querySelector("parsererror")) return null;

    const namespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(namespace, "svg");
    svg.setAttribute("viewBox", iconData.viewBox);
    addLucideDefaults(svg);

    function cloneSafeElement(source, destination) {
      Array.from(source.children).forEach((child) => {
        const name = child.localName;
        if (!SAFE_SVG_ELEMENTS.has(name)) return;
        const clone = document.createElementNS(namespace, name);
        Array.from(child.attributes).forEach((attribute) => {
          if (SAFE_SVG_ATTRIBUTES.has(attribute.name)) clone.setAttribute(attribute.name, attribute.value);
        });
        cloneSafeElement(child, clone);
        destination.append(clone);
      });
    }

    cloneSafeElement(parsed.documentElement, svg);
    return svg.childElementCount ? svg : null;
  }

  function createStatusBadge(status, className = "", href = "") {
    const normalizedStatus = typeof status === "string" ? status.trim().toLowerCase() : "";
    const label = MARINOS_STATUS_LABELS[normalizedStatus];
    if (!label) return null;

    const badge = href ? document.createElement("a") : document.createElement("span");
    badge.className = ["app-status", className].filter(Boolean).join(" ");
    badge.dataset.status = normalizedStatus;
    badge.textContent = label;
    if (href) badge.href = href;
    return badge;
  }

  function manifestProjectScalar(source, key) {
    if (typeof source !== "string") return "";
    const lines = source.replace(/\r\n?/g, "\n").split("\n");
    let projectIndent = null;

    for (const line of lines) {
      if (!line.trim() || line.trimStart().startsWith("#")) continue;
      const indent = line.length - line.trimStart().length;

      if (projectIndent === null) {
        if (/^project\s*:\s*(?:#.*)?$/.test(line.trim())) projectIndent = indent;
        continue;
      }

      if (indent <= projectIndent) break;
      if (indent !== projectIndent + 2) continue;

      const match = line.trim().match(/^([A-Za-z_-]+)\s*:\s*(?:"([^"]*)"|'([^']*)'|([^#]*?))\s*(?:#.*)?$/);
      if (!match || match[1] !== key) continue;
      return (match[2] ?? match[3] ?? match[4] ?? "").trim().toLowerCase();
    }
    return "";
  }

  let localManifestStatus = "";

  function renderAppTitleStatus(status, source) {
    const title = document.querySelector(".app-title");
    if (!title) return false;
    const badge = createStatusBadge(status, "app-title__status", MARINOS_STATUS_URL);
    if (!badge) return false;

    // Only replace badges owned by the shell. App-authored title content is
    // never removed. The source marker also lets catalog fallback yield to the
    // local manifest once it arrives.
    title.querySelector(".app-title__status[data-marinos-status]")?.remove();
    badge.dataset.marinosStatus = source;
    title.append(document.createTextNode(" "), badge);
    return true;
  }

  function manifestProjectStatus(source) {
    const value = manifestProjectScalar(source, "status");
    return MARINOS_STATUS_LABELS[value] ? value : "";
  }

  // The app's marin.yml, from the app's root. A page below the home page sets body[data-app-root] (for example "../"),
  // so "marin.yml" is not looked for next to that page, where there is none.
  function appManifestUrl() {
    const root = document.body && document.body.dataset ? document.body.dataset.appRoot : "";
    return `${root && /^(\.\/|(\.\.\/)+)$/.test(root) ? root : ""}marin.yml`;
  }

  // project.status in the app's own marin.yml is the local source of truth.
  // Read only that known scalar instead of introducing a browser YAML parser.
  // If it is missing/unavailable/legacy, catalog matching below remains the
  // compatibility fallback established in 1.2.0.
  const appManifestText = fetch(appManifestUrl(), { cache: "no-store" })
    .then((response) => (response.ok ? response.text() : Promise.reject(new Error("bad response"))));
  appManifestText
    .then((source) => {
      const status = manifestProjectStatus(source);
      if (!status) return;
      localManifestStatus = status;
      renderAppTitleStatus(status, "manifest");
    })
    .catch(() => {
      // Status is supplementary UI; leave catalog/static fallback behavior intact.
    });

  // Install, offline use and updates, for an app whose marin.yml has pwa: (docs/integration.md). install.py writes the
  // app's sw.js, manifest.webmanifest and pwa/ icons; this adds the manifest to the page, registers the worker and shows
  // the offline, back-online and update messages in one status line at the top of <main>. The worker's scope is the app's
  // folder, two levels above this file (vendor/marinos/), so apps that share a domain never share a worker.
  const PWA_ROOT = (() => {
    try { return SHELL_BASE ? new URL("../../", SHELL_BASE).href : ""; } catch { return ""; }
  })();
  const PWA_OFFLINE = {
    none: "You're offline. This app needs a connection to work.",
    shell: "You're offline. Pages you opened before still open, but data needs a connection.",
    full: "You're offline. You're using the copy saved on this device.",
  };
  const pwa = { mode: "", started: false, reloading: false, region: null, connection: null, update: null, updateText: null, online: 0 };

  // The direct scalars under a top-level block of marin.yml ({ offline: "full" }), or null when there is no such block.
  function manifestBlock(source, name) {
    if (typeof source !== "string") return null;
    let indent = null;
    const found = {};
    for (const line of source.replace(/\r\n?/g, "\n").split("\n")) {
      if (!line.trim() || line.trimStart().startsWith("#")) continue;
      const depth = line.length - line.trimStart().length;
      if (indent === null) {
        if (depth === 0 && new RegExp(`^${name}\\s*:\\s*(?:#.*)?$`).test(line.trim())) indent = depth;
        continue;
      }
      if (depth <= indent) break;
      const match = line.trim().match(/^([A-Za-z_-]+)\s*:\s*(?:"([^"]*)"|'([^']*)'|([^#]*?))\s*(?:#.*)?$/);
      if (match) found[match[1]] = (match[2] ?? match[3] ?? match[4] ?? "").trim();
    }
    return indent === null ? null : found;
  }

  // An app marks unsaved work with <body data-unsaved-work>; the shell never reloads a page that has it.
  function pwaUnsavedWork() {
    const body = document.body;
    return Boolean(body && body.hasAttribute("data-unsaved-work") && body.dataset.unsavedWork !== "false");
  }

  function pwaConnection() {
    if (!pwa.connection) return;
    window.clearTimeout(pwa.online);
    pwa.connection.textContent = navigator.onLine ? "" : PWA_OFFLINE[pwa.mode] || PWA_OFFLINE.none;
    pwa.connection.hidden = navigator.onLine;
  }

  // The status line exists, empty, before anything is said in it, so screen readers announce what is added later.
  function pwaStart(mode) {
    if (mode) pwa.mode = mode in PWA_OFFLINE ? mode : "none";
    if (pwa.started) return;
    pwa.started = true;
    const build = () => {
      const region = document.createElement("div");
      region.className = "marinos-pwa";
      region.setAttribute("role", "status");
      region.setAttribute("aria-live", "polite");
      const connection = document.createElement("p");
      connection.className = "marinos-pwa__line";
      connection.hidden = true;
      const update = document.createElement("div");
      update.className = "marinos-pwa__line";
      update.hidden = true;
      const updateText = document.createElement("p");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Update now";
      button.addEventListener("click", pwaApplyUpdate);
      update.append(updateText, button);
      region.append(connection, update);
      const main = document.querySelector("main");
      if (main) main.prepend(region);
      else document.body.prepend(region);
      Object.assign(pwa, { region, connection, update, updateText });
      window.addEventListener("offline", pwaConnection);
      window.addEventListener("online", () => {
        pwa.connection.hidden = false;
        pwa.connection.textContent = "You're back online.";
        window.clearTimeout(pwa.online);
        pwa.online = window.setTimeout(() => {
          if (navigator.onLine) pwaConnection();
        }, 8000);
      });
      if (!navigator.onLine) window.setTimeout(pwaConnection, 150);
      if (pwa.registration) pwaWatch(pwa.registration);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build, { once: true });
    else build();
  }

  function pwaOfferUpdate() {
    if (!pwa.update || !navigator.serviceWorker.controller) return;
    pwa.updateText.textContent = "A new version of this app is ready.";
    pwa.update.hidden = false;
  }

  function pwaApplyUpdate() {
    const waiting = pwa.registration && pwa.registration.waiting;
    if (pwaUnsavedWork()) {
      pwa.updateText.textContent = "Save your work first, then choose Update now.";
      return;
    }
    if (!waiting) {
      window.location.reload();
      return;
    }
    pwa.reloading = true;
    waiting.postMessage({ type: "marin-pwa-update" });
  }

  function pwaWatch(registration) {
    pwa.registration = registration;
    if (!registration || !pwa.update) return;
    if (registration.waiting) pwaOfferUpdate();
    if (registration.marinWatched) return;
    registration.marinWatched = true;
    registration.addEventListener("updatefound", () => {
      const next = registration.installing;
      if (next) next.addEventListener("statechange", () => {
        if (next.state === "installed") pwaOfferUpdate();
      });
    });
  }

  function marinPwa(source) {
    const settings = manifestBlock(source, "pwa");
    if (!settings || !PWA_ROOT || !("serviceWorker" in navigator)) return;
    if (settings.install !== "false") {
      const add = (rel, href) => {
        if (document.head.querySelector(`link[rel="${rel}"]`)) return;
        const link = document.createElement("link");
        link.rel = rel;
        link.href = href;
        document.head.append(link);
      };
      add("manifest", `${PWA_ROOT}manifest.webmanifest`);
      add("apple-touch-icon", `${PWA_ROOT}pwa/apple-touch-icon.png`);
    }
    pwaStart(settings.offline);
    navigator.serviceWorker.register(`${PWA_ROOT}sw.js`, { scope: PWA_ROOT }).then(pwaWatch).catch(() => {});
  }

  if ("serviceWorker" in navigator && PWA_ROOT) {
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (pwa.reloading) window.location.reload();
    });
    // Offline, marin.yml may not open: a page the app's own worker answers still gets the messages, in the worker's mode.
    // An app's own worker (one the shell did not write) does not answer, so it gets none.
    const controller = navigator.serviceWorker.controller;
    if (controller && controller.scriptURL === `${PWA_ROOT}sw.js`) {
      const channel = new MessageChannel();
      channel.port1.onmessage = (event) => {
        pwaStart(event.data && event.data.mode);
        navigator.serviceWorker.getRegistration(PWA_ROOT).then(pwaWatch).catch(() => {});
      };
      controller.postMessage({ type: "marin-pwa-mode" }, [channel.port2]);
    }
    appManifestText.then(marinPwa).catch(() => {});
  }

  function createMenuLink(entry) {
    const href = safeLinkUrl(entry?.url);
    const name = typeof entry?.name === "string" ? entry.name.trim() : "";
    if (!href || !name) return null;

    const link = document.createElement("a");
    link.href = href;

    const svg = createCatalogSvg(entry.icon);
    if (svg) {
      const icon = document.createElement("span");
      icon.className = "marinos-menu__icon";
      icon.setAttribute("aria-hidden", "true");
      icon.append(svg);
      link.append(icon);
    }

    const nameElement = document.createElement("span");
    nameElement.className = "marinos-menu__name";
    nameElement.textContent = name;
    link.append(nameElement);

    const badge = createStatusBadge(entry?.status, "marinos-menu__status");
    if (badge) link.append(badge);
    return link;
  }

  class MarinOsBanner extends HTMLElement {
    connectedCallback() {
      if (this.dataset.rendered === "true") return;
      this.dataset.rendered = "true";

      const label = normalizedAttribute(this, "label", "ALPHA");
      const catalogUrl = normalizedAttribute(this, "catalog-url", CATALOG_URL);
      const browseUrl = normalizedAttribute(this, "browse-url", MARINOS_URL);

      const banner = document.createElement("div");
      banner.className = "marinos-banner";

      const inner = document.createElement("div");
      inner.className = "marinos-banner__inner";

      const menu = document.createElement("div");
      menu.className = "menu marinos-menu";

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "menu-toggle marinos-menu__toggle";
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-controls", "marinos-menu-panel");

      const brandIcon = document.createElement("span");
      brandIcon.className = "marinos-banner__icon";
      brandIcon.setAttribute("aria-hidden", "true");
      brandIcon.append(createLucideIcon("layout-grid"));
      toggle.append(brandIcon, document.createTextNode("MarinOS"));

      if (label) {
        const statusBadge = createStatusBadge(label, "marinos-banner__status");
        if (statusBadge) {
          toggle.append(statusBadge);
        } else {
          // Preserve arbitrary pre-1.2.0 labels for compatibility. Known
          // Alpha/Beta/Live values use the shared app-status component.
          const sup = document.createElement("sup");
          sup.textContent = label;
          toggle.append(sup);
        }
      }

      const caret = createLucideIcon("chevron-down", "menu-toggle__caret");
      toggle.append(caret);

      const panel = document.createElement("div");
      panel.id = "marinos-menu-panel";
      panel.className = "menu-panel marinos-menu__panel";
      panel.hidden = true;
      panel.dataset.catalogUrl = catalogUrl;

      // Until the live catalog loads: the listed apps from the copy built into the shell, as text links (no icons or status).
      MARINOS_SITES.filter((site) => !site.unlisted).forEach((site) => {
        const link = createMenuLink(site);
        if (link && !window.location.href.startsWith(link.href)) panel.append(link);
      });

      const allLink = document.createElement("a");
      allLink.className = "marinos-menu__all";
      allLink.href = browseUrl;
      allLink.textContent = "Browse all in MarinOS";
      panel.append(allLink);

      menu.append(toggle, panel);
      inner.append(menu);
      banner.append(inner);
      this.replaceChildren(banner);
    }
  }

  class MarinAppHeader extends HTMLElement {
    connectedCallback() {
      if (this.dataset.rendered === "true") return;

      const iconTemplate = cloneTemplate(this, "template[data-icon]");
      const navigationTemplate = cloneTemplate(this, "template[data-navigation]");
      const appName = normalizedAttribute(this, "app-name", "Application");
      const description = normalizedAttribute(this, "app-description");
      const navigationLabel = normalizedAttribute(this, "navigation-label", "Application navigation");
      // The header holds only the app's own tabs. About, Updates and the other standard pages are in the footer of every app,
      // so the default is none; an app that must show one in its header names it in standard-links.
      const standardLinks = parseTokenList(this.getAttribute("standard-links"), "");

      if (!this.hasAttribute("app-name")) componentWarning(this, 'missing required "app-name" attribute');

      const header = document.createElement("header");
      header.className = "app-header";
      header.dataset.marinosShellVersion = SHELL_VERSION;

      const inner = document.createElement("div");
      inner.className = "app-header__inner";

      const identity = document.createElement("div");
      identity.className = "app-identity";

      const titleRow = document.createElement("div");
      titleRow.className = "app-title-row";

      const icon = document.createElement("span");
      icon.className = "app-icon";
      icon.setAttribute("aria-hidden", "true");
      if (iconTemplate) {
        iconTemplate.querySelectorAll("svg").forEach(addLucideDefaults);
        icon.append(iconTemplate);
      } else {
        icon.append(createLucideIcon("layout-grid"));
      }

      const titleCopy = document.createElement("div");
      titleCopy.className = "app-title-copy";
      // A page below the home page has a title of its own, which is the page's one h1: its header says title-heading="false" and the
      // app name is drawn the same way as plain text, still the link home.
      const heading = document.createElement(normalizedAttribute(this, "title-heading", "true") === "false" ? "p" : "h1");
      heading.className = "app-title";
      const homeLink = document.createElement("a");
      homeLink.className = "app-title__link";
      // The app's root: a page below the home page sets body[data-app-root] ("../"), so the app name links home from there too.
      homeLink.href = (document.body && document.body.dataset.appRoot) || "./";
      homeLink.setAttribute("aria-label", `${appName} home`);
      homeLink.textContent = appName;
      heading.append(homeLink);
      titleCopy.append(heading);

      if (description) {
        const subtitle = document.createElement("p");
        subtitle.className = "app-subtitle";
        subtitle.textContent = description;
        titleCopy.append(subtitle);
      }

      titleRow.append(icon, titleCopy);
      identity.append(titleRow);

      const actions = document.createElement("div");
      actions.className = "app-header__actions";

      const menuToggle = document.createElement("button");
      menuToggle.type = "button";
      menuToggle.className = "app-menu-toggle";
      menuToggle.id = "menu-toggle";
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-controls", "app-nav");
      menuToggle.textContent = normalizedAttribute(this, "menu-label", "Menu");

      const navigation = document.createElement("nav");
      navigation.className = "app-nav";
      navigation.id = "app-nav";
      navigation.setAttribute("aria-label", navigationLabel);

      const seenHrefs = new Set();
      if (navigationTemplate) {
        navigationTemplate.querySelectorAll("a[href]").forEach((sourceLink) => {
          const link = sourceLink.cloneNode(true);
          const href = link.getAttribute("href");
          if (!href || seenHrefs.has(href)) return;
          seenHrefs.add(href);
          navigation.append(link);
        });
      }

      standardLinks.forEach((key) => {
        const label = STANDARD_LINKS[key];
        const href = `#${key}`;
        if (!label || seenHrefs.has(href)) return;
        const link = document.createElement("a");
        link.href = href;
        link.textContent = label;
        seenHrefs.add(href);
        navigation.append(link);
      });

      // An app with nothing of its own in the header has no Menu button and no empty navigation landmark.
      if (!navigation.querySelector("a")) {
        menuToggle.hidden = true;
        navigation.hidden = true;
      }

      actions.append(menuToggle, navigation);
      inner.append(identity, actions);
      header.append(inner);

      this.replaceChildren(header);
      this.dataset.rendered = "true";
    }
  }

  class MarinAppInfo extends HTMLElement {
    connectedCallback() {
      if (this.dataset.rendered === "true") return;

      const templates = {
        about: cloneTemplate(this, "template[data-about]"),
        security: cloneTemplate(this, "template[data-security-intro]"),
        accessibility: cloneTemplate(this, "template[data-accessibility]"),
        tech: cloneTemplate(this, "template[data-tech]"),
        updates: cloneTemplate(this, "template[data-updates-intro]"),
      };
      const appName = normalizedAttribute(this, "app-name", "This application");
      const repo = normalizedAttribute(this, "repo");
      const securityJson = normalizedAttribute(this, "security-src", "security.json");
      const securityStandardUrl = normalizedAttribute(this, "security-standard-url", SECURITY_STANDARD_URL);
      const securityContactUrl = normalizedAttribute(this, "security-contact-url", ".well-known/security.txt");
      const sectionKeys = parseTokenList(
        this.getAttribute("sections"),
        "about security accessibility tech updates"
      ).filter((key, index, values) => STANDARD_LINKS[key] && values.indexOf(key) === index);

      if (!this.hasAttribute("app-name")) componentWarning(this, 'missing recommended "app-name" attribute');
      if (sectionKeys.includes("updates") && !repo) {
        componentWarning(this, 'the Updates section has no "repo" attribute');
      }

      const fragment = document.createDocumentFragment();

      sectionKeys.forEach((key) => {
        const existing = document.getElementById(key);
        if (existing && !this.contains(existing)) {
          componentWarning(this, `#${key} already exists; the shell did not create a duplicate section`);
          return;
        }

        const section = document.createElement("section");
        section.id = key;
        section.className = "app-card";
        section.dataset.tabSection = key;
        section.hidden = true;

        const heading = document.createElement("h2");
        heading.textContent = STANDARD_LINKS[key];
        section.append(heading);

        if (key === "about") {
          if (templates.about) {
            section.append(templates.about);
          } else {
            const paragraph = document.createElement("p");
            paragraph.textContent = `${appName} is a MarinOS application maintained by the County of Marin.`;
            section.append(paragraph);
          }

          const relatedKeys = sectionKeys.filter((item) => item !== "about");
          if (relatedKeys.length) {
            const relatedHeading = document.createElement("h3");
            relatedHeading.textContent = "Related information";
            const list = document.createElement("ul");
            relatedKeys.forEach((item) => {
              const listItem = document.createElement("li");
              const link = document.createElement("a");
              link.href = `#${item}`;
              link.textContent = STANDARD_LINKS[item];
              listItem.append(link);
              list.append(listItem);
            });
            section.append(relatedHeading, list);
          }
        }

        if (key === "security") {
          const standard = document.createElement("p");
          standard.append(document.createTextNode(`${appName} follows the `));
          const standardLink = document.createElement("a");
          standardLink.href = securityStandardUrl;
          standardLink.textContent = "MarinOS security standard";
          standard.append(standardLink, document.createTextNode("."));
          section.append(standard);

          if (templates.security) section.append(templates.security);

          const reportHeading = document.createElement("h3");
          reportHeading.textContent = "Report an issue";
          const reportParagraph = document.createElement("p");
          reportParagraph.append(document.createTextNode("See "));
          const reportLink = document.createElement("a");
          reportLink.href = securityContactUrl;
          reportLink.textContent = "security.txt";
          reportParagraph.append(reportLink, document.createTextNode(" for contact details."));

          const applicationHeading = document.createElement("h3");
          applicationHeading.textContent = "Application security";
          const status = document.createElement("p");
          status.className = "app-help-text";
          status.dataset.securityStatus = "";
          status.setAttribute("role", "status");
          status.setAttribute("aria-live", "polite");
          status.setAttribute("aria-atomic", "true");
          status.textContent = loadingMessage();
          const content = document.createElement("div");
          content.dataset.securityContent = "";

          const technicalHeading = document.createElement("h3");
          technicalHeading.textContent = "Technical information";
          const technicalList = document.createElement("ul");
          // security.txt is already linked under "Report an issue" above, so it is not repeated here.
          [
            [securityJson, "security.json"],
          ].forEach(([href, label]) => {
            const item = document.createElement("li");
            const link = document.createElement("a");
            link.href = href;
            link.textContent = label;
            item.append(link);
            technicalList.append(item);
          });

          section.dataset.securityJson = securityJson;
          section.append(
            reportHeading,
            reportParagraph,
            applicationHeading,
            status,
            content,
            technicalHeading,
            technicalList
          );
        }

        if (key === "accessibility") {
          const standardParagraph = document.createElement("p");
          // The link to WCAG is given once, under "Accessibility standard" below; repeating the same
          // link in nearby text only adds noise for people using a screen reader.
          standardParagraph.textContent = `${appName} targets WCAG 2.2 Level AA.`;
          section.append(standardParagraph);

          if (templates.accessibility) section.append(templates.accessibility);

          const scoreHeading = document.createElement("h3");
          scoreHeading.textContent = "Accessibility score";
          const status = document.createElement("p");
          status.className = "app-help-text";
          status.dataset.accessibilityStatus = "";
          status.setAttribute("role", "status");
          status.setAttribute("aria-live", "polite");
          status.setAttribute("aria-atomic", "true");
          status.textContent = loadingMessage();
          const content = document.createElement("div");
          content.dataset.accessibilityContent = "";
          // The score is read live from lighthouse/lighthouse.json at the data address,
          // looked up by this app's catalog id (app-id attribute, the
          // header's app-id, or <body data-app-id>; else matched by URL).
          section.dataset.accessibilityScores = "";
          section.dataset.accessibilityAppId = normalizedAttribute(this, "app-id");

          const aboutHeading = document.createElement("h3");
          aboutHeading.textContent = "About the score";
          const aboutParagraph = document.createElement("p");
          aboutParagraph.textContent =
            "Scores come from Google Lighthouse accessibility testing through the PageSpeed Insights API. Scores range from 0\u2013100. Automated testing can identify many accessibility issues, but a score does not determine WCAG conformance.";

          const standardHeading = document.createElement("h3");
          standardHeading.textContent = "Accessibility standard";
          const standardText = document.createElement("p");
          standardText.append(document.createTextNode("County of Marin digital services target "));
          const standardLink = document.createElement("a");
          standardLink.href = WCAG_URL;
          standardLink.textContent = "WCAG 2.2 Level AA";
          standardText.append(
            standardLink,
            document.createTextNode(
              ". WCAG provides internationally recognized requirements for making web content accessible to people with disabilities."
            )
          );

          const reportHeading = document.createElement("h3");
          reportHeading.textContent = "Report an issue";
          const reportText = document.createElement("p");
          reportText.textContent = `If you experience an accessibility problem with ${appName}, report the issue so we can review it.`;
          const reportParagraph = document.createElement("p");
          const reportLink = document.createElement("a");
          reportLink.href = FEEDBACK_URL;
          reportLink.textContent = "Report an accessibility issue";
          reportParagraph.append(reportLink);

          section.append(
            scoreHeading,
            status,
            content,
            aboutHeading,
            aboutParagraph,
            standardHeading,
            standardText,
            reportHeading,
            reportText,
            reportParagraph
          );
        }

        if (key === "tech") {
          if (templates.tech) section.append(templates.tech);
          const intro = document.createElement("p");
          intro.textContent = `What ${appName} is made of: its languages, software dependencies, and whether it uses AI as part of the deployed service.`;
          const status = document.createElement("p");
          status.className = "app-help-text";
          status.dataset.techStatus = "";
          status.setAttribute("role", "status");
          status.setAttribute("aria-live", "polite");
          status.setAttribute("aria-atomic", "true");
          status.textContent = loadingMessage();
          const content = document.createElement("div");
          content.dataset.techContent = "";
          // Read live from tech/tech.json at the data address by catalog id (app-id
          // attribute, the header's app-id, or <body data-app-id>; else URL).
          section.dataset.techData = "";
          section.dataset.techAppId = normalizedAttribute(this, "app-id");
          section.append(intro, status, content);
        }

        if (key === "updates") {
          if (templates.updates) section.append(templates.updates);
          const status = document.createElement("p");
          status.className = "app-help-text";
          status.dataset.updatesStatus = "";
          status.setAttribute("role", "status");
          status.setAttribute("aria-live", "polite");
          status.setAttribute("aria-atomic", "true");
          if (repo) status.textContent = loadingMessage();
          else status.textContent = "Updates are not configured for this application.";
          const list = document.createElement("div");
          list.dataset.updatesList = "";
          if (repo) section.dataset.updatesRepo = repo;
          section.dataset.appName = appName;
          section.append(status, list);
        }

        fragment.append(section);
      });

      this.replaceChildren(fragment);
      this.dataset.rendered = "true";
    }
  }

  // The feedback address: the app's own `feedback-url` when it has one, else the MarinOS form.
  // A value that is filled in but is not an https address is a mistake to fix, not a reason to
  // quietly use another form, so it returns null and the link is left out.
  function resolveFeedbackUrl(element) {
    const configured = normalizedAttribute(element, "feedback-url");
    if (!configured) return FEEDBACK_URL;
    let url;
    try {
      url = new URL(configured);
    } catch {
      url = null;
    }
    if (!url || url.protocol !== "https:") {
      componentWarning(element, `"feedback-url" must be a full https address; the feedback link is left out: ${configured}`);
      return null;
    }
    return url.href;
  }

  let footerCount = 0;

  // The app's footer links: a visible app name that also names the <nav>, then one list. The list has role="list"
  // because Safari stops calling a list a list once its bullets are hidden.
  function footerAppLinks(appName, links) {
    footerCount += 1;
    const nameId = `app-footer-name-${footerCount}`;
    const group = document.createElement("div");
    group.className = "app-footer__group";
    const name = document.createElement("span");
    name.className = "app-footer__app-name";
    name.id = nameId;
    name.textContent = appName;
    const navigation = document.createElement("nav");
    navigation.className = "app-footer__nav";
    navigation.setAttribute("aria-labelledby", nameId);
    const list = document.createElement("ul");
    list.className = "app-footer__list";
    list.setAttribute("role", "list");
    links.forEach(({ href, label }) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.setAttribute("href", href);
      link.textContent = label;
      item.append(link);
      list.append(item);
    });
    navigation.append(list);
    group.append(name, navigation);
    return group;
  }

  // Which standard sections the app has: the `sections` of the page's marin-app-info (its default is all five),
  // plus any the page builds by hand with that id (MarinOS lists only Updates and draws the rest itself).
  // A page with no marin-app-info (a page below the home page) links to all five on the home page.
  function footerSections() {
    const standard = Object.keys(STANDARD_LINKS);
    const info = document.querySelector("marin-app-info");
    if (!info) return standard;
    const listed = parseTokenList(info.getAttribute("sections"), standard.join(" "));
    return standard.filter((key) => listed.includes(key) || document.getElementById(key));
  }

  function isDataLink({ href, label }) {
    return label.toLowerCase() === "data" || /#data$/i.test(href);
  }

  class MarinAppFooter extends HTMLElement {
    connectedCallback() {
      if (this.dataset.rendered === "true") return;

      const appName = normalizedAttribute(this, "app-name", "Application");
      // Pages below the home page pass `app-url` (for example "../"), so About, Security and the
      // other standard links open the home page's sections. On the home page itself it is left out
      // and the links stay in the page.
      const appUrl = normalizedAttribute(this, "app-url");
      const extraLinksTemplate = this.querySelector("template[data-footer-links]");

      if (!this.hasAttribute("app-name")) componentWarning(this, 'missing required "app-name" attribute');

      // Feedback sits in normal flow just above the footer's top border: no fixed or sticky position.
      const feedbackUrl = resolveFeedbackUrl(this);
      const feedback = document.createElement("div");
      feedback.className = "app-footer__feedback";
      if (feedbackUrl) {
        const link = document.createElement("a");
        link.className = "app-feedback";
        link.setAttribute("href", feedbackUrl);
        link.append(createLucideIcon("message-square"));
        const label = document.createElement("span");
        label.textContent = `Share your ${appName} feedback`;
        link.append(label);
        feedback.append(link);
      }

      const footer = document.createElement("footer");
      footer.className = "app-footer";
      footer.setAttribute("role", "contentinfo");
      footer.dataset.marinosShellVersion = SHELL_VERSION;

      const inner = document.createElement("div");
      inner.className = "app-footer__inner";

      // App-owned footer links are intentionally narrow: only top-level anchors
      // with an href and visible label are accepted. Rebuild rather than clone arbitrary markup.
      const sections = footerSections();
      const requiredDestinations = new Set(Object.keys(STANDARD_LINKS).map((key) => `#${key}`));
      const seenExtraDestinations = new Set();
      const extraLinks = [];
      if (extraLinksTemplate instanceof HTMLTemplateElement) {
        Array.from(extraLinksTemplate.content.children).forEach((source) => {
          if (!(source instanceof HTMLAnchorElement)) return;
          const href = source.getAttribute("href")?.trim() || "";
          const label = source.textContent?.trim() || "";
          if (!href || !label) return;

          let destinationKey;
          if (href.startsWith("#")) {
            destinationKey = href.toLowerCase();
          } else {
            let destination;
            try {
              destination = new URL(href, window.location.href);
            } catch {
              return;
            }
            if (!["http:", "https:"].includes(destination.protocol)) return;
            destinationKey = destination.href;
          }
          if (requiredDestinations.has(destinationKey) || seenExtraDestinations.has(destinationKey)) return;

          seenExtraDestinations.add(destinationKey);
          extraLinks.push({ href, label });
        });
      }
      // About first, then the app's own links in the order written, then Security, Accessibility, Tech and Updates,
      // then Data last. A standard link is shown only when the app has that section.
      const standardLink = (key) => ({ href: `${appUrl}#${key}`, label: STANDARD_LINKS[key] });
      const appLinks = [
        ...sections.filter((key) => key === "about").map(standardLink),
        ...extraLinks.filter((link) => !isDataLink(link)),
        ...sections.filter((key) => key !== "about").map(standardLink),
        ...extraLinks.filter(isDataLink),
      ];
      inner.append(footerAppLinks(appName, appLinks));

      // One link back to the MarinOS homepage, on the row below. MarinOS itself sets hide-platform-link.
      if (!this.hasAttribute("hide-platform-link")) {
        const platform = document.createElement("p");
        platform.className = "app-footer__platform";
        const link = document.createElement("a");
        link.setAttribute("href", MARINOS_URL);
        link.textContent = "MarinOS";
        platform.append(link);
        inner.append(platform);
      }

      footer.append(inner);
      this.replaceChildren(feedback, footer);
      this.dataset.rendered = "true";

      // On the home page the links open sections in the page: mark the open one, and after a click move focus to the
      // section's heading so keyboard and screen reader users land where the link took them.
      if (!appUrl) {
        const inPage = Array.from(footer.querySelectorAll('.app-footer__list a[href^="#"]'));
        const markCurrent = () => {
          const hash = window.location.hash.slice(1);
          const target = hash ? document.getElementById(hash) : null;
          const owner = target?.closest("[data-tab-section]")?.dataset.tabSection || hash;
          inPage.forEach((link) => {
            if (owner && link.getAttribute("href") === `#${owner}`) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
          });
        };
        // The section opens on the hash change, after the click, so focus waits for it.
        const focusSection = (id) => {
          const section = document.getElementById(id);
          if (!section || section.hidden) return;
          const heading = section.querySelector("h1, h2, h3") || section;
          if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
          heading.focus();
        };
        let pendingFocus = null;
        inPage.forEach((link) => {
          link.addEventListener("click", () => {
            const id = link.getAttribute("href").slice(1);
            if (window.location.hash === `#${id}`) focusSection(id);
            else pendingFocus = id;
          });
        });
        markCurrent();
        window.addEventListener("hashchange", () => {
          markCurrent();
          if (!pendingFocus) return;
          const id = pendingFocus;
          pendingFocus = null;
          setTimeout(() => focusSection(id), 0);
        });
      }
    }
  }

  const componentDefinitions = [
    ["marin-os-banner", MarinOsBanner],
    ["marin-app-header", MarinAppHeader],
    ["marin-app-info", MarinAppInfo],
    ["marin-app-footer", MarinAppFooter],
  ];

  componentDefinitions.forEach(([name, constructor]) => {
    if (!customElements.get(name)) customElements.define(name, constructor);
  });

  // A failure has to be seen: show the status line the shell added. One the app wrote itself is left as it is.
  function revealInsertedStatus(status) {
    if (status && "marinInserted" in status.dataset) status.classList.remove("visually-hidden");
  }

  function ensureInfrastructure() {
    if (!document.querySelector(".skip-link")) {
      const skipLink = document.createElement("a");
      skipLink.className = "skip-link";
      skipLink.href = "#main";
      skipLink.textContent = "Skip to main content";
      document.body.prepend(skipLink);
    }

    const main = document.querySelector("main#main");
    if (!main) {
      console.warn(`[Marin App Shell ${SHELL_VERSION}] No <main id="main"> element was found.`);
      return;
    }

    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
    if (!document.querySelector("#app-status-message")) {
      const status = document.createElement("div");
      status.id = "app-status-message";
      // Heard but not seen, so a loading message does not push the page down. An app whose people need to read its
      // messages writes its own element in the HTML.
      status.className = "visually-hidden";
      status.dataset.marinInserted = "";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      main.prepend(status);
    }
  }

  ensureInfrastructure();

  const menuToggle = document.querySelector("#menu-toggle");
  const navigation = document.querySelector("#app-nav");
  const menuQuery = window.matchMedia("(max-width: 720px)");

  function closeMenu() {
    menuToggle?.setAttribute("aria-expanded", "false");
    navigation?.removeAttribute("data-open");
  }

  if (menuToggle && navigation) {
    menuToggle.addEventListener("click", () => {
      const open = menuToggle.getAttribute("aria-expanded") !== "true";
      menuToggle.setAttribute("aria-expanded", String(open));
      navigation.toggleAttribute("data-open", open);
    });

    navigation.addEventListener("click", (event) => {
      if (event.target instanceof HTMLAnchorElement && menuQuery.matches) closeMenu();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
        closeMenu();
        menuToggle.focus();
      }
    });

    menuQuery.addEventListener("change", (event) => {
      if (!event.matches) closeMenu();
    });
  }

  // Each .menu (a toggle button and its panel) opens and closes with no per-page script. An app that builds a menu after the page
  // loads (Marin Learn's notes) calls window.marinWireMenus(container) once the menu is in the page.
  function wireMenu(menu) {
    const toggle = menu.querySelector(":scope > .menu-toggle");
    const panel = menu.querySelector(":scope > .menu-panel");
    if (!toggle || !panel || menu.dataset.menuWired) return;
    menu.dataset.menuWired = "true";

    function closeMenuPanel() {
      toggle.setAttribute("aria-expanded", "false");
      panel.hidden = true;
    }

    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      document.querySelectorAll(".menu-toggle[aria-expanded='true']").forEach((otherToggle) => {
        if (otherToggle !== toggle) {
          otherToggle.setAttribute("aria-expanded", "false");
          otherToggle.closest(".menu")?.querySelector(":scope > .menu-panel")?.setAttribute("hidden", "");
        }
      });
      toggle.setAttribute("aria-expanded", String(open));
      panel.hidden = !open;
    });

    // Focus leaving the menu (Tab past its last item, Shift+Tab before its button) closes it, so the open panel never
    // covers what gets focus next (WCAG 2.4.12). A click on the page is handled below.
    menu.addEventListener("focusout", (event) => {
      if (toggle.getAttribute("aria-expanded") === "true" && event.relatedTarget && !menu.contains(event.relatedTarget)) closeMenuPanel();
    });

    panel.addEventListener("click", (event) => {
      if (!event.target.closest("a, button")) return;
      // The item is about to be hidden: keep focus on the menu's button, not lost on the page.
      const hadFocus = panel.contains(document.activeElement);
      closeMenuPanel();
      if (hadFocus) toggle.focus();
    });

    // Arrow keys, Home and End move between the items of an open menu; Down (or Up) on the button opens it and moves to
    // the first (or last) item. Tab leaves the menu as usual. A menu never opens on hover.
    const menuItems = () => [...panel.querySelectorAll("a[href], button:not([disabled])")].filter((item) => !item.hidden);
    toggle.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      if (toggle.getAttribute("aria-expanded") !== "true") toggle.click();
      const items = menuItems();
      (event.key === "ArrowDown" ? items[0] : items[items.length - 1])?.focus();
    });
    panel.addEventListener("keydown", (event) => {
      const items = menuItems();
      const index = items.indexOf(document.activeElement);
      let next;
      if (event.key === "ArrowDown") next = items[(index + 1) % items.length];
      else if (event.key === "ArrowUp") next = items[(index - 1 + items.length) % items.length];
      else if (event.key === "Home") next = items[0];
      else if (event.key === "End") next = items[items.length - 1];
      else return;
      event.preventDefault();
      next?.focus();
    });

    document.addEventListener("click", (event) => {
      if (toggle.getAttribute("aria-expanded") === "true" && !menu.contains(event.target)) closeMenuPanel();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        closeMenuPanel();
        toggle.focus();
      }
    });
  }

  function wireMenus(root = document) {
    root.querySelectorAll(".menu").forEach(wireMenu);
  }

  wireMenus();
  window.marinWireMenus = wireMenus;

  // A site that moved after this shell was built: take its address from the live catalog, and point every link the page
  // already drew at the old address (the footer's MarinOS link, the status badge, the menu) at the new one.
  function applyLiveSites(entries) {
    if (!Array.isArray(entries)) return;
    entries.forEach((entry) => {
      const url = safeLinkUrl(entry?.url);
      if (!url || typeof entry.id !== "string") return;
      const before = marinosSites.get(entry.id);
      marinosSites.set(entry.id, url);
      if (!before || before === url) return;
      document.querySelectorAll("a[href]").forEach((link) => {
        if (link.href.startsWith(before)) link.href = url + link.href.slice(before.length);
      });
    });
  }

  // MarinOS banner menu: refresh from marinos/catalog.json so a new app
  // shows up in every other app's banner automatically, instead of every
  // app's HTML needing a hand edit. Falls back to the page's static links —
  // never touches the DOM — if the fetch fails, times out, or the response
  // isn't shaped as expected. Cached in localStorage for a few hours so a
  // visit doesn't refetch the catalog on every page load.
  const marinosMenuPanel = document.querySelector("#marinos-menu-panel");
  if (marinosMenuPanel) {
    const menuCatalogUrl = marinosMenuPanel.dataset.catalogUrl || CATALOG_URL;
    // Bump this whenever the expected catalog shape or rendering changes
    // (for example, adding the `icon` field) so browsers holding an older
    // cached shape refetch immediately instead of waiting out the TTL.
    const CACHE_KEY = "marinos-catalog-cache-v3";
    const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

    function readCatalogCache() {
      try {
        const raw = localStorage.getItem(CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed.entries) || typeof parsed.fetchedAt !== "number") return null;
        if (Date.now() - parsed.fetchedAt > CACHE_TTL_MS) return null;
        return parsed.entries;
      } catch {
        return null;
      }
    }

    function writeCatalogCache(entries) {
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ entries, fetchedAt: Date.now() }));
      } catch {
        // Storage full or unavailable — refetching next load is fine.
      }
    }

    function renderMarinosMenu(entries) {
      if (!Array.isArray(entries)) return;
      const current = window.location.href;
      // An app marked "unlisted": true in the catalog is not shown in the menu.
      const links = entries
        .filter((entry) => !(entry && entry.unlisted))
        .map((entry) => createMenuLink(entry))
        .filter((link) => link && !current.startsWith(link.href));
      if (!links.length) return;

      const allLink = marinosMenuPanel.querySelector(".marinos-menu__all");
      marinosMenuPanel.querySelectorAll("a:not(.marinos-menu__all)").forEach((link) => link.remove());
      const fragment = document.createDocumentFragment();
      fragment.append(...links);
      if (allLink) allLink.before(fragment);
      else marinosMenuPanel.append(fragment);
    }

    function renderOwnStatusBadge(entries) {
      if (!Array.isArray(entries) || localManifestStatus) return;

      const header = document.querySelector("marin-app-header");
      const appId = (header ? normalizedAttribute(header, "app-id") : "") || document.body.dataset.appId || "";
      const current = window.location.href;
      const self = appId
        ? entries.find((entry) => entry && entry.id === appId)
        : entries.find((entry) => {
            const href = safeLinkUrl(entry?.url);
            return href && current.startsWith(href);
          });
      renderAppTitleStatus(self?.status, "catalog");
    }

    // Stale-while-revalidate: the cache is only for instant paint on repeat
    // visits, never for skipping the network. Always fetch fresh in the
    // background and re-render if it differs, so a catalog.json fix reaches
    // a returning visitor on the next load instead of up to CACHE_TTL_MS
    // later — a stale-icon report once took hours to explain because of
    // this cache, before it revalidated on every load like this.
    const cachedEntries = readCatalogCache();
    if (cachedEntries) {
      applyLiveSites(cachedEntries);
      renderMarinosMenu(cachedEntries);
      renderOwnStatusBadge(cachedEntries);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    fetch(menuCatalogUrl, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("bad response"))))
      .then((entries) => {
        writeCatalogCache(entries);
        applyLiveSites(entries);
        if (JSON.stringify(entries) !== JSON.stringify(cachedEntries)) {
          renderMarinosMenu(entries);
          renderOwnStatusBadge(entries);
        }
      })
      .catch(() => {
        // Leave whatever's already rendered (cache or static banner links) as-is.
      })
      .finally(() => clearTimeout(timeout));
  }

  const documentHeadings = document.querySelectorAll(
    ".docs-content h2, .docs-content h3, .docs-content h4, .content h2, .content h3, .content h4"
  );

  const claimedHeadingIds = new Set(Array.from(document.querySelectorAll("[id]"), (element) => element.id));

  function headingTargetId(heading) {
    if (heading.id) return heading.id;

    const section = heading.closest("section[id]");
    if (section && section.querySelector(":scope > h2, :scope > h3, :scope > h4") === heading) {
      return section.id;
    }

    const base = heading.textContent
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "section";
    let id = base;
    let suffix = 2;
    while (claimedHeadingIds.has(id)) {
      id = `${base}-${suffix}`;
      suffix += 1;
    }
    heading.id = id;
    claimedHeadingIds.add(id);
    return id;
  }

  documentHeadings.forEach((heading) => {
    // A heading nobody sees (one there to keep the levels in order) gets no link: it would be a tab stop with nothing to show.
    if (heading.classList.contains("visually-hidden")) return;
    // A card's name is its only link.
    if (heading.closest("[data-card]")) return;
    if (heading.querySelector(".heading-anchor")) return;
    const targetId = headingTargetId(heading);

    const anchor = document.createElement("a");
    anchor.className = "heading-anchor";
    anchor.href = `#${targetId}`;
    anchor.setAttribute("aria-label", `Link to ${heading.textContent.trim()}`);
    anchor.textContent = "#";
    heading.append(" ", anchor);
  });

  // "On this page" table of contents: every .docs-toc / .toc marks the link for the
  // section being read with aria-current="location" (CSS makes it bold and accent
  // blue). The current section is the last one whose top has scrolled past a line
  // near the top of the window; at the very bottom of the page the last section
  // counts, even when it is too short to reach that line. Set data-on-this-page-line
  // on the list to move the line. A page that adds its
  // table of contents after load calls window.marinOnThisPage(nav).
  //
  // On a narrow screen the list sits above the content, so it starts closed: its heading gets a button that opens it
  // (data-toc="open" on the box). The heading's own words stay beside the button for wide screens, where the list is
  // always open and CSS hides the button; only one of the two shows at a time.
  let tocCount = 0;
  function marinTocToggle(toc) {
    const heading = toc.querySelector(":scope > h2");
    const list = toc.querySelector(":scope > ul, :scope > ol");
    if (!heading || !list || toc.dataset.toc) return;
    if (!list.id) list.id = `marin-toc-${++tocCount}`;
    const label = document.createElement("span");
    label.className = "toc__label";
    label.append(...heading.childNodes);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "toc__toggle";
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", list.id);
    button.append(document.createTextNode(label.textContent.trim()), createLucideIcon("chevron-down", "menu-toggle__caret"));
    button.addEventListener("click", () => {
      const open = button.getAttribute("aria-expanded") !== "true";
      button.setAttribute("aria-expanded", String(open));
      toc.dataset.toc = open ? "open" : "closed";
    });
    heading.replaceChildren(label, button);
    toc.dataset.toc = "closed";
  }

  function marinOnThisPage(toc) {
    if (toc) marinTocToggle(toc);
    if (!toc || toc.dataset.onThisPageReady) return;
    const items = Array.from(toc.querySelectorAll('a[href^="#"]'))
      .filter((link) => link.hash.length > 1)
      .map((link) => ({ link, target: document.getElementById(decodeURIComponent(link.hash.slice(1))) }))
      .filter((item) => item.target);
    if (!items.length) return;
    toc.dataset.onThisPageReady = "true";

    let scheduled = false;
    function update() {
      scheduled = false;
      // The reading line: a quarter of the way down the window by default, or the
      // pixel distance from the top set with data-on-this-page-line (a page of short
      // sections wants a line near the top so a section at the top is the current one).
      const line = Number(toc.dataset.onThisPageLine);
      const threshold = line > 0 ? line : Math.max(96, window.innerHeight * 0.28);
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      let current = items[0];
      items.forEach((item) => {
        if (item.target.offsetParent === null) return;
        if (item.target.getBoundingClientRect().top <= threshold) current = item;
      });
      if (atBottom) current = items[items.length - 1];
      items.forEach((item) => {
        if (item === current) item.link.setAttribute("aria-current", "location");
        else item.link.removeAttribute("aria-current");
      });
    }
    function schedule() {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("hashchange", schedule);
    // Stop listening when the page replaces this table of contents.
    const watcher = new MutationObserver(() => {
      if (!document.contains(toc)) {
        window.removeEventListener("scroll", schedule);
        window.removeEventListener("resize", schedule);
        window.removeEventListener("hashchange", schedule);
        watcher.disconnect();
      }
    });
    watcher.observe(document.body, { childList: true, subtree: true });
    update();
  }
  window.marinOnThisPage = marinOnThisPage;
  document.querySelectorAll(".docs-toc, .toc").forEach(marinOnThisPage);

  // Steps layout: <nav class="steps" data-steps> holds an <ol> of links to the step sections (.step, each with an
  // h2 and any .step-box parts). One step shows at a time; without JavaScript every step stays on the page and the
  // links jump down to it. The shell:
  //  - marks the current link aria-current="step" and gives every link a state word ("Completed", "Current",
  //    "Up next") in a .step-state span, with data-step-state for the styles. Completed means earlier unless the
  //    nav has data-steps-complete="app": then a step is completed only when the app says so with
  //    setComplete(id) (a tool app, where a step needs real input such as a file). Nothing is saved. Any step can
  //    be opened at any time, forward or back,
  //  - in an app-marked nav, shows a step's .step-empty block, and hides the rest of the step but its h2 and
  //    pager, until every step listed in its data-step-needs ("upload design") is completed,
  //  - writes the "Step 2 of 6: Analyze" line and a progress bar into .steps-progress, and shows it. The line is
  //    not a live region: the current step's h2 is described by a hidden "Step 2 of 6", so when focus moves to the
  //    heading a screen reader says the heading and the position once,
  //  - sets the page title to "App: Analyze (step 2 of 6)" (the app is the title up to " | ") while the steps are on
  //    screen, and puts the original title back when another tab is shown (WCAG 2.4.2),
  //  - ends every step with Previous and Next buttons ([data-prev-step], [data-next-step] hold the step id; a step
  //    that already has its own .steps-pager keeps it, and its buttons stay hidden in the page until JavaScript runs),
  //    and shows the toggle that controls the column, which is also hidden until JavaScript runs,
  //  - builds "On this page" into [data-steps-toc] from the current step's .step-box headings (h3), giving
  //    each box an id, and rebuilds it when the step changes,
  //  - on a narrow screen closes the open step list when a step is chosen, so the step shows,
  //  - follows the address: #step or #box-inside-a-step, the Back button, and moves focus to the step's h2
  //    when the person changes step,
  //  - dispatches a bubbling "marin-step-change" event on the nav ({ detail: { id, index, total, name } }), and
  //    "marin-step-complete" ({ detail: { id, complete } }) when the app changes a step's completed state.
  // marinSteps(nav) returns { go, show, setComplete, isComplete }; called again on the same nav it returns the same
  // object, so an app gets it with marinSteps(document.querySelector("nav[data-steps]")) after the shell started it.
  // Link text is "1. Name" (a number in the words, never in a shape).
  const STEP_STATE_WORDS = { complete: "Completed", current: "Current", upcoming: "Up next" };
  function marinSteps(nav) {
    if (!nav) return null;
    if (nav.dataset.stepsReady) return nav.marinStepsControl || null;
    const steps = Array.from(nav.querySelectorAll('a[href^="#"]'))
      .map((link) => ({ link, id: decodeURIComponent(link.hash.slice(1)) }))
      .map((step) => ({ ...step, section: document.getElementById(step.id) }))
      .filter((step) => step.section);
    if (!steps.length) return null;
    nav.dataset.stepsReady = "true";

    const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    steps.forEach((step) => {
      if (!step.link.querySelector(".step-name")) {
        const text = step.link.textContent.trim();
        step.link.textContent = "";
        const name = document.createElement("span");
        name.className = "step-name";
        name.textContent = text;
        const state = document.createElement("span");
        state.className = "step-state";
        step.link.append(name, state);
      }
      step.label = step.link.querySelector(".step-name").textContent.trim();
      step.title = step.label.replace(/^\d+\.\s*/, "");
      step.needs = (step.section.dataset.stepNeeds || "").split(/\s+/).filter(Boolean);
      step.section.querySelectorAll(".step-box").forEach((box) => {
        const heading = box.querySelector("h3");
        if (heading && !box.id) box.id = `${step.id}-${slug(heading.textContent)}`;
      });
    });

    // Previous and Next are part of the layout: every step ends with them unless the page already wrote its own
    // .steps-pager. Next is the one solid button, with the next step's name in lowercase and an arrow after the words;
    // Previous is a quiet icon-only button with the arrow before it, named by aria-label and title. The first step has no
    // Previous and the last has no Next (they are left out, never disabled). The arrows are drawn by the shell and are
    // decoration. Both buttons sit in a named nav (not role=group, whose Pico styles join the buttons), 44 px or more, in the tab order after the step's content.
    steps.forEach((step, index) => {
      if (step.section.querySelector(".steps-pager")) return;
      const pager = document.createElement("nav");
      pager.className = "steps-pager";
      pager.setAttribute("aria-label", "Previous and next step");
      if (index > 0) {
        const name = `Previous: ${steps[index - 1].title.toLowerCase()}`;
        const previous = document.createElement("button");
        previous.type = "button";
        previous.className = "action-button";
        previous.dataset.prevStep = steps[index - 1].id;
        previous.dataset.icon = "arrow-left";
        previous.setAttribute("aria-label", name);
        previous.title = name;
        pager.append(previous);
      }
      if (index < steps.length - 1) {
        const next = document.createElement("button");
        next.type = "button";
        next.className = "primary";
        next.dataset.nextStep = steps[index + 1].id;
        next.dataset.iconEnd = "arrow-right";
        next.textContent = `Next: ${steps[index + 1].title.toLowerCase()}`;
        pager.append(next);
      }
      step.section.append(pager);
    });

    const progress = document.querySelector(".steps-progress");
    let progressText = null;
    let progressBar = null;
    if (progress) {
      progressText = progress.querySelector("p");
      progressBar = progress.querySelector("progress");
      if (!progressText) {
        progressText = document.createElement("p");
        progress.append(progressText);
      }
      if (!progressBar) {
        progressBar = document.createElement("progress");
        progressBar.setAttribute("aria-hidden", "true");
        progress.append(progressBar);
      }
      progressBar.max = steps.length;
      progress.hidden = false;
    }
    document.querySelectorAll("[data-next-step], [data-prev-step]").forEach((button) => { button.hidden = false; });
    // The hidden position the current heading is described by ("Step 2 of 6").
    const position = document.createElement("span");
    position.id = "steps-position";
    position.className = "visually-hidden";
    (progress || nav).append(position);
    const baseTitle = document.title;
    const appName = baseTitle.split(" | ")[0];
    const host = nav.closest("section");
    let currentStep = steps[0];
    let currentIndex = 0;
    function syncTitle() {
      document.title = host && host.hidden ? baseTitle : `${appName}: ${currentStep.title} (step ${currentIndex + 1} of ${steps.length})`;
    }
    const panel = nav.closest(".search-sidebar");
    if (panel && panel.id) document.querySelectorAll(`button[aria-controls="${panel.id}"]`).forEach((button) => { button.hidden = false; });

    // An app-marked nav: a step is completed when the app says so, and a step that needs others waits for them.
    const appMarks = nav.dataset.stepsComplete === "app";
    const completed = new Set();
    const isComplete = (id) => completed.has(id);
    const waiting = (step) => appMarks && step.needs.some((id) => !completed.has(id));

    const tocHolder = document.querySelector("[data-steps-toc]");
    let tocStep = null;
    function buildToc(step) {
      const key = `${step.id}${waiting(step) ? ":waiting" : ""}`;
      if (!tocHolder || tocStep === key) return;
      tocStep = key;
      tocHolder.textContent = "";
      // A waiting step shows only its empty state, so it has no parts to list.
      if (waiting(step)) return;
      const boxes = Array.from(step.section.querySelectorAll(".step-box[id]"));
      if (boxes.length < 2) return;
      const toc = document.createElement("nav");
      toc.className = "toc steps-toc";
      toc.setAttribute("aria-label", "On this page");
      const title = document.createElement("h2");
      title.textContent = "On this page";
      const list = document.createElement("ul");
      boxes.forEach((box) => {
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = `#${box.id}`;
        link.textContent = box.querySelector("h3").textContent;
        // The step is named after the visible words, so the link still says where it goes out of context.
        const context = document.createElement("span");
        context.className = "visually-hidden";
        context.textContent = ` (${step.label})`;
        link.append(context);
        item.append(link);
        list.append(item);
      });
      toc.append(title, list);
      tocHolder.append(toc);
      marinOnThisPage(toc);
    }

    const indexOf = (id) => steps.findIndex((step) => step.id === id);
    function stepOfHash(hash) {
      if (indexOf(hash) >= 0) return hash;
      const target = hash ? document.getElementById(hash) : null;
      const section = target && target.closest(".step");
      return section && indexOf(section.id) >= 0 ? section.id : steps[0].id;
    }

    function paint(current) {
      steps.forEach((step, index) => {
        step.section.hidden = index !== current;
        step.section.toggleAttribute("data-step-waiting", waiting(step));
        const done = appMarks ? completed.has(step.id) : index < current;
        const state = index === current ? "current" : done ? "complete" : "upcoming";
        step.link.dataset.stepState = state;
        step.link.querySelector(".step-state").textContent = STEP_STATE_WORDS[state];
        if (state === "current") step.link.setAttribute("aria-current", "step");
        else step.link.removeAttribute("aria-current");
      });
    }

    function show(id, moveFocus) {
      const current = Math.max(indexOf(id), 0);
      paint(current);
      const step = steps[current];
      currentStep = step;
      currentIndex = current;
      position.textContent = `Step ${current + 1} of ${steps.length}`;
      steps.forEach((other) => {
        const heading = other.section.querySelector(":scope > h2");
        if (!heading) return;
        if (other === step) heading.setAttribute("aria-describedby", position.id);
        else heading.removeAttribute("aria-describedby");
      });
      syncTitle();
      buildToc(step);
      if (progress) {
        progressText.textContent = `Step ${current + 1} of ${steps.length}: ${step.title}`;
        progressBar.value = current + 1;
      }
      nav.dispatchEvent(new CustomEvent("marin-step-change", { bubbles: true, detail: { id: step.id, index: current, total: steps.length, name: step.title } }));
      if (moveFocus) focusHeading(step);
    }

    function focusHeading(step) {
      const heading = step.section.querySelector(":scope > h2");
      if (!heading) return;
      heading.tabIndex = -1;
      heading.focus();
      heading.scrollIntoView({ block: "start" });
    }

    // A link to a part of a step ("On this page", or any link to something inside a step) scrolls to the part and
    // moves focus to its heading. A part that is not shown, in a waiting step, leaves the person at the step heading.
    function focusPart(step, part) {
      if (!part.getClientRects().length) {
        focusHeading(step);
        return;
      }
      const target = part.querySelector(":scope > h3") || part;
      if (!target.matches("a[href], button, input, select, textarea, summary, [tabindex]")) target.tabIndex = -1;
      target.focus({ preventScroll: true });
      part.scrollIntoView({ block: "start" });
    }

    // On a narrow screen the open list sits above the step, so choosing a step closes it and the step is what shows.
    const narrowScreen = window.matchMedia("(max-width: 850px)");
    function closeListOnNarrow() {
      if (!narrowScreen.matches || !panel || !panel.id) return;
      const toggle = document.querySelector(`button[aria-controls="${panel.id}"]`);
      if (toggle && toggle.getAttribute("aria-expanded") === "true") toggle.click();
    }

    function go(id) {
      const url = new URL(window.location.href);
      url.hash = id;
      window.history.pushState(null, "", url);
      show(id, true);
    }

    steps.forEach((step) => {
      step.link.addEventListener("click", (event) => {
        event.preventDefault();
        closeListOnNarrow();
        go(step.id);
      });
    });
    document.querySelectorAll("[data-next-step], [data-prev-step]").forEach((button) => {
      button.addEventListener("click", () => go(button.dataset.nextStep || button.dataset.prevStep));
    });
    // Back and Forward between steps move focus to the heading, like Next and Previous. A link to a part of a step also
    // comes through here, and goes to the part. A hash that names another tab (About, Updates) leaves the step alone.
    window.addEventListener("popstate", () => {
      const hash = window.location.hash.slice(1);
      const target = hash ? document.getElementById(decodeURIComponent(hash)) : null;
      const part = target && indexOf(target.id) < 0 && target.closest(".step") ? target : null;
      if (hash && indexOf(hash) < 0 && !part) return;
      // The browser clears focus right after a history event, so the heading or part takes it a moment later.
      show(stepOfHash(hash), false);
      const step = currentStep;
      window.setTimeout(() => (part ? focusPart(step, part) : focusHeading(step)), 0);
    });
    // The title follows the tab: it is the step's while the steps are shown and the page's own when another tab is.
    if (host) new MutationObserver(syncTitle).observe(host, { attributes: true, attributeFilter: ["hidden"] });

    const hash = window.location.hash.slice(1);
    show(stepOfHash(hash), false);
    const first = hash ? document.getElementById(decodeURIComponent(hash)) : null;
    if (first && first.classList.contains("step-box")) first.scrollIntoView();

    // The app marks a step completed (setComplete("upload")) or not (setComplete("upload", false)). The current step
    // stays where it is; the states, the empty states and "On this page" follow.
    function setComplete(id, complete = true) {
      if (!appMarks || indexOf(id) < 0 || completed.has(id) === Boolean(complete)) return;
      if (complete) completed.add(id);
      else completed.delete(id);
      paint(currentIndex);
      buildToc(currentStep);
      nav.dispatchEvent(new CustomEvent("marin-step-complete", { bubbles: true, detail: { id, complete: Boolean(complete) } }));
    }
    const control = { go, show, setComplete, isComplete };
    nav.marinStepsControl = control;
    return control;
  }
  window.marinSteps = marinSteps;
  document.querySelectorAll("nav[data-steps]").forEach(marinSteps);

  // Collapsible filter panels (Marin UI 1.28.0): any button[data-filter-toggle] hides and shows the filter
  // panel it controls (aria-controls) inside its nearest .search-layout. The shell draws the Lucide
  // panel-right-open icon while the panel is open and panel-left-open while it is hidden (unless the button holds
  // its own SVGs marked data-filter-icon="open" and "closed"), sets aria-expanded, data-open on the panel and
  // data-filters ("open" or "closed") on the layout, starts open on wide screens (a choice made there is remembered
  // per app and toggle in this browser) and closed up to 850px, names the button "Filter" (or data-filter-label)
  // plus ", N active" from data-filter-active, and dispatches a bubbling "marin-filters-change" event
  // ({ detail: { open, button, panel } }) so an app can resize anything sized by the results. Hiding the panel
  // never changes a filter. The button has no visible text, so its name is its label.
  function setupFilterToggles(filterToggles) {
  if (filterToggles.length) {
    const narrowFilters = window.matchMedia("(max-width: 850px)");

    function filterStorageKey(button) {
      const app = document.body.dataset.appId || window.location.pathname;
      return `marinos.filters.${app}.${button.dataset.filterToggle || "filters"}`;
    }

    function savedFilterChoice(button) {
      try {
        return window.localStorage.getItem(filterStorageKey(button));
      } catch {
        return null;
      }
    }

    function setFilterPanel(button, open, remember) {
      const layout = button.closest(".search-layout");
      const panel = document.getElementById(button.getAttribute("aria-controls"));
      if (!layout || !panel) return;
      panel.dataset.open = String(open);
      layout.dataset.filters = open ? "open" : "closed";
      button.setAttribute("aria-expanded", String(open));
      // SVG elements have no hidden property, so the attribute is toggled directly.
      button.querySelector('[data-filter-icon="open"]')?.toggleAttribute("hidden", !open);
      button.querySelector('[data-filter-icon="closed"]')?.toggleAttribute("hidden", open);
      if (remember && !narrowFilters.matches) {
        try {
          window.localStorage.setItem(filterStorageKey(button), open ? "open" : "closed");
        } catch {
          // The choice is just not remembered.
        }
      }
      layout.dispatchEvent(new CustomEvent("marin-filters-change", { bubbles: true, detail: { open, button, panel } }));
    }

    function nameFilterToggle(button) {
      const count = Number(button.dataset.filterActive) || 0;
      const base = button.dataset.filterLabel || "Filter";
      const name = count ? `${base}, ${count} active` : base;
      button.setAttribute("aria-label", name);
      button.title = name;
    }

    function applyFilterDefaults() {
      filterToggles.forEach((button) => {
        setFilterPanel(button, !narrowFilters.matches && savedFilterChoice(button) !== "closed", false);
      });
    }

    const filterNames = new MutationObserver((records) => records.forEach((record) => nameFilterToggle(record.target)));
    filterToggles.forEach((button) => {
      if (!button.querySelector("svg")) {
        const open = createLucideIcon("panel-right-open");
        const closed = createLucideIcon("panel-left-open");
        open.dataset.filterIcon = "open";
        closed.dataset.filterIcon = "closed";
        button.append(open, closed);
      }
      nameFilterToggle(button);
      filterNames.observe(button, { attributes: true, attributeFilter: ["data-filter-active", "data-filter-label"] });
      button.addEventListener("click", () => {
        const panel = document.getElementById(button.getAttribute("aria-controls"));
        if (panel) setFilterPanel(button, panel.dataset.open !== "true", true);
      });
      // On a narrow screen the open panel sits over the results: Escape closes it and returns to its button.
      document.getElementById(button.getAttribute("aria-controls"))?.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || !narrowFilters.matches || event.defaultPrevented) return;
        setFilterPanel(button, false, true);
        button.focus();
      });
    });
    narrowFilters.addEventListener("change", applyFilterDefaults);
    applyFilterDefaults();
  }
  }
  setupFilterToggles(document.querySelectorAll("button[data-filter-toggle]"));

  // Filter column drawn from filters.json: <div class="search-side" data-filter-column="filters.json"> inside a
  // .search-layout. The file is checked against schemas/filter-panel.schema.json; the shell draws the toggle
  // button, the "Filter" title, the Reset button, the "Search" field and each group, so no app writes the words
  // or the markup. Options come from the app's own data (options.from) or from the file's own list.
  //  - data-filter-name (default: the app id) names the toggle and its saved open/closed choice.
  //  - Choices live in the address (q, and each group's param; a date range uses param-from and param-to).
  //  - The column element gets filterState (search and every group's choice), setCounts(groupId, {value: n}) and
  //    reset(), and dispatches bubbling events: "marin-filter-ready" once drawn and "marin-filter-change"
  //    ({ detail: { state, source } }) when a choice changes (search waits for a pause in typing).
  //  - Options are never disabled, even with a count of 0, so they stay reachable by keyboard and screen reader.
  //  - The toggle's name carries the active count ("Filter, 3 active"). Reset says "Filters reset." through
  //    #app-status-message (or the column's own status line) and leaves focus on the Reset button; the app's own
  //    results status says how many results are left.
  const FILTER_SEARCH_PAUSE = 400;

  async function renderFilterColumn(column) {
    const getJson = async (path) => {
      const response = await fetch(path);
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      return response.json();
    };
    const make = (tag, attributes = {}, children = []) => {
      const node = document.createElement(tag);
      Object.entries(attributes).forEach(([key, value]) => {
        if (value === false || value == null) return;
        if (key === "text") node.textContent = value;
        else node.setAttribute(key, value === true ? "" : value);
      });
      node.append(...children);
      return node;
    };
    const compare = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });

    const config = await getJson(column.dataset.filterColumn);
    const name = column.dataset.filterName || document.body.dataset.appId || "filters";
    const panelId = `${name}-filter-panel`;
    const titleId = `${panelId}-title`;
    const url = new URL(window.location.href);

    async function resolveOptions(spec, groupBy = []) {
      if (spec.app) return [];
      if (spec.values) return spec.values.map((one) => ({ value: String(one.value), label: one.label, count: null, hidden: one.hidden === true }));
      const data = await getJson(spec.from);
      const records = spec.records ? spec.records.split(".").reduce((found, key) => found?.[key], data) : data;
      const found = new Map();
      (Array.isArray(records) ? records : []).forEach((record) => {
        [].concat(record?.[spec.valueField] ?? []).forEach((value) => {
          if (value === "" || value == null) return;
          const key = String(value);
          const label = spec.labelField && !Array.isArray(record[spec.valueField]) ? String(record[spec.labelField] ?? key) : key;
          const parent = spec.parentField && !Array.isArray(record[spec.valueField]) && record[spec.parentField] ? String(record[spec.parentField]) : "";
          const entry = found.get(key) || { value: key, label, count: 0, parent, path: groupBy.map((field) => String(record[field] ?? "Other")) };
          entry.count += 1;
          found.set(key, entry);
        });
      });
      // "order": "data" keeps the choices in the order the file lists them, instead of A to Z.
      return spec.order === "data" ? [...found.values()] : [...found.values()].sort((a, b) => compare(a.label, b.label));
    }

    const groups = await Promise.all(
      config.groups.map(async (group) => ({ ...group, param: group.param || group.id, list: group.options ? await resolveOptions(group.options, group.groupBy) : [] }))
    );

    const latest = (group) => group.list.map((one) => one.value).sort(compare).pop() || "";
    const defaultFor = (group) => {
      if (group.type === "checkbox" || group.type === "nested-checkbox") return [...(group.default || [])];
      if (group.type === "date-range") return { from: "", to: "" };
      if (group.type === "radio" || group.type === "select") return group.default === "latest" ? latest(group) : group.default ?? "";
      return "";
    };
    const isMany = (group) => group.type === "checkbox" || group.type === "nested-checkbox";
    // "address": false in the file keeps every choice out of the address (a table's own filter, say).
    const addressOn = config.address !== false;
    // "fromParam" and "toParam" name a date range's address parameters, for an app whose links already used them.
    const dateParams = (group) => [group.fromParam || `${group.param}-from`, group.toParam || `${group.param}-to`];
    const fromAddress = (group) => {
      const params = url.searchParams;
      if (!addressOn) return defaultFor(group);
      // "separator" reads a list written in one parameter ("a,b"), as an app's older shared links did.
      if (isMany(group)) return params.has(group.param) ? params.getAll(group.param).flatMap((one) => (group.separator ? one.split(group.separator) : [one])).filter(Boolean) : defaultFor(group);
      if (group.type === "date-range") {
        // Only real dates count, and a range written backwards is turned round, as an app's older links expected.
        const [fromKey, toKey] = dateParams(group);
        const day = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value || "") ? value : "");
        const range = { from: day(params.get(fromKey)), to: day(params.get(toKey)) };
        return range.from && range.to && range.from > range.to ? { from: range.to, to: range.from } : range;
      }
      return params.has(group.param) ? params.get(group.param) : defaultFor(group);
    };

    const state = { search: addressOn ? url.searchParams.get("q") || "" : "", groups: {} };
    groups.forEach((group) => {
      state.groups[group.id] = fromAddress(group);
    });

    const isActive = (group) => {
      const value = state.groups[group.id];
      if (group.type === "date-range") return Boolean(value.from || value.to);
      // A hidden choice (a "Report dates" time range) is what the app shows, not something the person chose.
      if (group.list.some((option) => option.hidden && option.value === value)) return false;
      return JSON.stringify(value) !== JSON.stringify(defaultFor(group));
    };
    const activeCount = () => (state.search.trim() ? 1 : 0) + groups.filter(isActive).length;

    const status = document.querySelector("#app-status-message") || make("div", { class: "visually-hidden", role: "status", "aria-live": "polite", "aria-atomic": "true" });
    const announce = (message) => {
      status.textContent = "";
      window.setTimeout(() => {
        status.textContent = message;
      }, 50);
    };

    // The results message. An element marked data-filter-results beside the column (inside the same .search-layout)
    // holds it; without one the column announces it through the status line. The app calls setResults(count) after
    // it has filtered, and the column says "N results." once, or "No results." Reset is only in the column, beside its title.
    // A <marin-results> there draws the line itself: the column gives it the count and the choices that narrow it.
    const resultsLine = () => column.closest(".search-layout")?.querySelector("marin-results");
    const resultsEl = resultsLine() ? null : column.closest(".search-layout")?.querySelector("[data-filter-results]");
    if (resultsEl) {
      resultsEl.setAttribute("role", "status");
      resultsEl.setAttribute("aria-live", "polite");
      resultsEl.setAttribute("aria-atomic", "true");
    }
    let resetPending = false;
    let resetTimer;

    // The toggle button, then the panel.
    const toggle = make("button", { type: "button", id: `${panelId}-toggle`, class: "filter-toggle", "data-filter-toggle": name, "aria-controls": panelId });
    const resetIcon = createLucideIcon("rotate-ccw");
    const resetButton = make("button", { type: "button", class: "action-button", "aria-label": "Reset filters", title: "Reset filters" }, [resetIcon]);
    const header = make("div", { class: "search-panel-header" }, [make("h2", { class: "search-panel-title", id: titleId, text: "Filter" }), resetButton]);

    // The search box is left out when the file has no "search" (a short list that needs none).
    let searchInput = null;
    let searchField = null;
    if (config.search) {
      searchInput = make("input", { type: "search", id: config.search.id, autocomplete: "off" });
      searchInput.value = state.search;
      searchField = make("div", { class: "search-input-field" }, [make("label", { for: config.search.id, text: "Search" }), searchInput]);
    }

    const controls = {};
    const groupCounts = {};
    const disabledGroups = new Set();
    const summaryFor = (group) => {
      const count = state.groups[group.id].length;
      return count ? `${count} selected` : group.allLabel;
    };
    const countNote = (option) => (option.count == null ? [] : [" ", make("span", { class: "search-facet-count", text: `(${option.count})` })]);

    function buildGroup(group) {
      const legendId = `${panelId}-${group.id}-legend`;
      const fieldset = make("fieldset", { class: "search-facet-group", id: `${group.id}-facet` }, [make("legend", { id: legendId, text: group.label })]);
      const controlId = (value) => `${panelId}-${group.id}-${String(value).replace(/[^a-z0-9]+/gi, "-")}`;
      if (isMany(group)) {
        const by = group.groupBy || [];
        const inputs = [];
        const summaries = [];
        const chosen = () => state.groups[group.id];
        // A choice whose parentField names another choice in the same list is listed under that parent (a division
        // under its department). Parent and child are separate checkboxes; choosing one does not choose the other.
        const item = (option, children) => {
          const input = make("input", { type: "checkbox", name: group.id, value: option.value, id: `${panelId}-${group.id}-${inputs.length}` });
          input.checked = chosen().includes(option.value);
          inputs.push(input);
          const under = children.get(option.value) || [];
          return make("li", {}, [
            make("label", {}, [input, make("span", { text: option.label }), ...countNote(option)]),
            ...(under.length ? [make("ul", { class: "search-facet-list search-facet-children" }, under.map((child) => item(child, children)))] : []),
          ]);
        };
        const list = (options) => {
          const ids = new Set(options.map((option) => option.value));
          const children = new Map();
          options.forEach((option) => {
            if (option.parent && option.parent !== option.value && ids.has(option.parent)) children.set(option.parent, [...(children.get(option.parent) || []), option]);
          });
          const placed = new Set();
          const mark = (option) => { placed.add(option.value); (children.get(option.value) || []).forEach(mark); };
          const roots = options.filter((option) => !(option.parent && option.parent !== option.value && ids.has(option.parent)));
          roots.forEach(mark);
          // A loop of parents (a is under b, b is under a) has no top; its choices are listed at the top, not lost.
          const loose = options.filter((option) => !placed.has(option.value));
          loose.forEach((option) => children.delete(option.value));
          return make("ul", { class: "search-facet-list", id: by.length ? null : `${group.id}-options` }, [...roots, ...loose].map((option) => item(option, children)));
        };
        // Nested groups (groupBy): one collapsed group for each value of a field, in the order the data first shows them.
        // A choice whose path is shorter than the depth sits directly in the group above (a facet with only one group).
        const branch = (options, depth, trail = []) => {
          if (depth >= by.length) return list(options);
          const deeper = (option) => option.path.length > depth && option.path[depth] != null;
          const parts = new Map();
          options.filter(deeper).forEach((option) => parts.set(option.path[depth], [...(parts.get(option.path[depth]) || []), option]));
          const wrap = make("div");
          const here = options.filter((option) => !deeper(option));
          if (here.length) wrap.append(list(here));
          parts.forEach((subset, name) => {
            const summary = make("summary", { text: name });
            const key = [...trail, name].join(" / ");
            summaries.push({ summary, name, key, values: new Set(subset.map((option) => option.value)) });
            wrap.append(make("details", { class: "mm-facet-group", open: subset.some((option) => chosen().includes(option.value)) }, [summary, branch(subset, depth + 1, [...trail, name])]));
          });
          return wrap;
        };
        let simpleSummary;
        let body;
        if (by.length) body = branch(group.list, 0);
        else if (group.collapsed === false) body = list(group.list);
        else {
          simpleSummary = make("summary", { id: `${group.id}-summary`, text: summaryFor(group) });
          body = make("details", { class: "mm-facet-group", open: chosen().length > 0 }, [simpleSummary, list(group.list)]);
        }
        fieldset.append(body);
        const refresh = () => {
          if (simpleSummary) simpleSummary.textContent = summaryFor(group);
          summaries.forEach(({ summary, name, key, values }) => {
            const count = chosen().filter((value) => values.has(value)).length;
            const total = (groupCounts[group.id] || {})[key];
            summary.textContent = `${name}${total == null ? "" : ` (${total})`}${count ? ` (${count} selected)` : ""}`;
          });
        };
        refresh();
        fieldset.addEventListener("change", () => {
          state.groups[group.id] = inputs.filter((input) => input.checked).map((input) => input.value);
          refresh();
          changed(group.id);
        });
        controls[group.id] = { list: fieldset, refresh, sync() {
          inputs.forEach((input) => { input.checked = chosen().includes(input.value); });
          refresh();
          // A group holding a choice is open, so a choice set by the app is never hidden; with nothing chosen (Reset) all close.
          fieldset.querySelectorAll("details").forEach((details) => { details.open = Boolean(details.querySelector("input:checked")); });
        } };
      } else if (group.type === "radio") {
        const list = make("ul", { class: "search-facet-list", id: `${group.id}-options` });
        group.list.forEach((option) => {
          const input = make("input", { type: "radio", name: `${panelId}-${group.id}`, value: option.value, id: controlId(option.value) });
          input.checked = state.groups[group.id] === option.value;
          list.append(make("li", { hidden: option.hidden }, [make("label", {}, [input, make("span", { text: option.label }), ...countNote(option)])]));
        });
        fieldset.append(list);
        list.addEventListener("change", (event) => {
          state.groups[group.id] = event.target.value;
          changed(group.id);
        });
        controls[group.id] = { list, sync() { list.querySelectorAll("input").forEach((input) => { input.checked = input.value === state.groups[group.id]; }); } };
      } else if (group.type === "select") {
        const select = make("select", { id: `${panelId}-${group.id}`, "aria-labelledby": legendId }, group.allLabel ? [make("option", { value: "", text: group.allLabel })] : []);
        group.list.forEach((option) => select.append(make("option", { value: option.value, text: option.label, hidden: option.hidden })));
        select.value = state.groups[group.id];
        fieldset.append(select);
        select.addEventListener("change", () => {
          state.groups[group.id] = select.value;
          changed(group.id);
        });
        controls[group.id] = { select, sync() { select.value = state.groups[group.id]; } };
      } else {
        // A To date before the From date is not applied: both fields are marked invalid, tied to a visible message
        // that is announced, and the results stay as they were until the range is fixed.
        const rangeError = make("p", { class: "app-error", id: `${panelId}-${group.id}-error`, role: "alert", hidden: true, text: "The To date must be on or after the From date." });
        const showRange = (bad) => {
          rangeError.hidden = !bad;
          [from.input, to.input].forEach((one) => {
            if (bad) {
              one.setAttribute("aria-invalid", "true");
              one.setAttribute("aria-describedby", rangeError.id);
            } else {
              one.removeAttribute("aria-invalid");
              one.removeAttribute("aria-describedby");
            }
          });
        };
        const field = (edge, text) => {
          const input = make("input", { type: "date", id: `${panelId}-${group.id}-${edge}` });
          input.value = state.groups[group.id][edge];
          input.addEventListener("change", () => {
            const next = { ...state.groups[group.id], [edge]: input.value };
            const bad = Boolean(next.from && next.to && next.from > next.to);
            showRange(bad);
            if (bad) return;
            state.groups[group.id] = next;
            changed(group.id);
          });
          return { input, wrapper: make("div", { class: "search-input-field" }, [make("label", { for: input.id, text }), input]) };
        };
        const from = field("from", "From");
        const to = field("to", "To");
        fieldset.append(from.wrapper, to.wrapper, rangeError);
        controls[group.id] = { sync() { from.input.value = state.groups[group.id].from; to.input.value = state.groups[group.id].to; showRange(false); } };
      }
      // A group whose choices the app supplies has nothing to show until it does, or if there are none.
      if (group.options?.app && group.list.length === 0) fieldset.hidden = true;
      return fieldset;
    }

    const fieldsets = new Map(groups.map((group) => [group.id, buildGroup(group)]));
    const aside = make("aside", { id: panelId, class: "search-sidebar", "aria-labelledby": titleId, "data-open": "false" }, [header, ...(searchField ? [searchField] : []), ...fieldsets.values()]);
    column.replaceChildren(toggle, aside);
    if (!status.isConnected) column.append(status);

    function writeAddress() {
      if (!addressOn) return;
      const next = new URL(window.location.href);
      const keys = ["q", ...groups.flatMap((group) => [group.param, ...dateParams(group)])];
      keys.forEach((key) => next.searchParams.delete(key));
      if (state.search.trim()) next.searchParams.set("q", state.search.trim());
      groups.forEach((group) => {
        const value = state.groups[group.id];
        if (!isActive(group)) return;
        if (isMany(group)) {
          if (value.length && group.separator) next.searchParams.set(group.param, value.join(group.separator));
          else if (value.length) value.forEach((one) => next.searchParams.append(group.param, one));
          else next.searchParams.append(group.param, "");
        } else if (group.type === "date-range") {
          const [fromKey, toKey] = dateParams(group);
          if (value.from) next.searchParams.set(fromKey, value.from);
          if (value.to) next.searchParams.set(toKey, value.to);
        } else next.searchParams.set(group.param, value);
      });
      try {
        window.history.replaceState(window.history.state, "", next.href);
      } catch {
        // The address just is not updated.
      }
    }

    const snapshot = () => JSON.parse(JSON.stringify({ search: state.search, groups: state.groups }));
    function changed(source) {
      toggle.dataset.filterActive = String(activeCount());
      writeAddress();
      column.dispatchEvent(new CustomEvent("marin-filter-change", { bubbles: true, detail: { state: snapshot(), source } }));
    }

    let searchTimer;
    searchInput?.addEventListener("input", () => {
      state.search = searchInput.value;
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => changed("search"), FILTER_SEARCH_PAUSE);
    });
    searchInput?.addEventListener("search", () => {
      window.clearTimeout(searchTimer);
      state.search = searchInput.value;
      changed("search");
    });

    function reset() {
      window.clearTimeout(searchTimer);
      state.search = "";
      if (searchInput) searchInput.value = "";
      groups.forEach((group) => {
        state.groups[group.id] = defaultFor(group);
        controls[group.id].sync();
      });
      // The app's change handler usually calls setResults, which then says "Filters reset. N results." as one
      // message; if it does not within a moment, "Filters reset." is said on its own.
      resetPending = true;
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        if (!resetPending) return;
        resetPending = false;
        announce("Filters reset.");
      }, 600);
      changed("reset");
    }

    // The choices that narrow the list beyond how the page opens, as [{ label, values }], in the column's order, the
    // search last. A choice that is on when the page opens, a hidden one (Report dates) and a checkbox group with every
    // choice or none checked narrow nothing, so they are left out.
    function narrowingChoices() {
      const labelOf = (group, value) => group.list.find((option) => option.value === value)?.label ?? value;
      const day = (value) => new Date(`${value}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      const found = groups.filter(isActive).map((group) => {
        const value = state.groups[group.id];
        let values = [];
        if (isMany(group)) {
          const every = group.list.length > 0 && group.list.every((option) => value.includes(option.value));
          if (!every) values = group.list.filter((option) => value.includes(option.value)).map((option) => option.label);
        } else if (group.type === "date-range") {
          values = [value.from && value.to ? `${day(value.from)} to ${day(value.to)}` : value.from ? `From ${day(value.from)}` : `Until ${day(value.to)}`];
        } else if (value !== "") values = [labelOf(group, value)];
        return { label: group.label, values };
      });
      if (state.search.trim()) found.push({ label: "Search", values: [`\u201c${state.search.trim()}\u201d`] });
      return found.filter((one) => one.values.length);
    }

    function setResults(count, text) {
      const lead = resetPending ? "Filters reset. " : "";
      resetPending = false;
      window.clearTimeout(resetTimer);
      const line = resultsLine();
      if (line?.show) {
        if (text) console.warn("[Marin App Shell] setResults: <marin-results> writes its own words; the text given is not used.");
        line.show(count, narrowingChoices(), lead);
        return;
      }
      // text may be a string, or a node an app built (a line with some words in another weight).
      const isNode = Boolean(text && typeof text === "object" && text.nodeType);
      const message = lead + (isNode ? text.textContent : text || (count === 0 ? "No results." : `${count} ${count === 1 ? "result" : "results"}.`));
      if (!resultsEl) {
        announce(message);
        return;
      }
      // "Filters reset." is for the ear: it sits in a visually hidden span in front of the app's own words, so the line a
      // sighted person reads stays the app's line.
      const spoken = lead ? [make("span", { class: "visually-hidden", text: lead })] : [];
      if (isNode) resultsEl.replaceChildren(...spoken, text);
      else resultsEl.replaceChildren(...spoken, text || (count === 0 ? "No results." : `${count} ${count === 1 ? "result" : "results"}.`));
    }
    resetButton.addEventListener("click", reset);

    // Counts shown beside each choice. Options are never disabled, so a count of 0 is still reachable.
    function setCounts(groupId, counts) {
      const control = controls[groupId];
      if (!control?.list) return;
      control.list.querySelectorAll("li").forEach((item) => {
        const label = item.querySelector(":scope > label");
        const input = label.querySelector("input");
        let note = label.querySelector(".search-facet-count");
        if (!note) {
          note = make("span", { class: "search-facet-count" });
          label.append(" ", note);
        }
        note.textContent = `(${counts[input.value] ?? 0})`;
      });
    }

    // Matching. The file names the record field each group looks at ("field": "themes", a dot path such as
    // "venue.name"; a list of values counts as each of them) and the fields the search reads ("search.fields").
    // matchesRecord(record) is true when (it is not called matches: that name is the browser's own Element.matches, which
    // selector tools call on every element) the record fits the search and every group that has a choice (OR inside a
    // group, AND across groups); a group with no "field" is the app's own to apply. skip leaves groups out.
    // updateCounts(records) shows beside every choice how many of the records would match if that choice were
    // added, which leaves out its own group so its other choices stay visible.
    const valuesAt = (record, path) => {
      let found = [record];
      String(path).split(".").forEach((key) => {
        found = found.flatMap((one) => (one == null ? [] : [].concat(one).map((item) => item?.[key])))
          .flatMap((item) => (Array.isArray(item) ? item : [item])).filter((item) => item != null && item !== "");
      });
      return found.map((item) => String(item).trim());
    };
    const searchCache = new WeakMap();
    const searchTextOf = (record) => {
      if (!searchCache.has(record)) searchCache.set(record, config.search.fields.map((field) => valuesAt(record, field).join(" ")).join(" ").toLowerCase());
      return searchCache.get(record);
    };
    column.matchesRecord = (record, options = {}) => {
      const skip = options.skip || [];
      const query = state.search.trim().toLowerCase();
      if (query && config.search?.fields?.length) {
        const words = config.search.match === "words" ? query.split(/\s+/) : [query];
        const text = searchTextOf(record);
        if (!words.every((word) => text.includes(word))) return false;
      }
      return groups.every((group) => {
        if (!group.field || skip.includes(group.id)) return true;
        const value = state.groups[group.id];
        if (group.type === "date-range") {
          if (!value.from && !value.to) return true;
          const day = (valuesAt(record, group.field)[0] || "").slice(0, 10);
          return Boolean(day) && !(value.from && day < value.from) && !(value.to && day > value.to);
        }
        const chosen = isMany(group) ? value : value === "" ? [] : [value];
        if (!chosen.length) return true;
        const have = valuesAt(record, group.field);
        return chosen.some((one) => have.includes(one));
      });
    };
    column.filter = (records, options) => records.filter((record) => column.matchesRecord(record, options));
    // options.extra(record) is the app's own test (a time window, a tab), applied to every count; options.skip
    // { groupId: [other group ids] } leaves more groups out of one group's counts.
    column.updateCounts = (records, options = {}) => {
      const extra = options.extra || (() => true);
      groups.forEach((group) => {
        if (!group.field || group.type === "date-range" || !controls[group.id]?.list) return;
        const skip = [group.id, ...((options.skip || {})[group.id] || [])];
        const by = group.groupBy || [];
        const paths = new Map(group.list.map((option) => [option.value, option.path]));
        const counts = {};
        const totals = {};
        by.length && group.list.forEach((option) => {
          for (let depth = 1; depth <= Math.min(option.path.length, by.length); depth += 1) totals[option.path.slice(0, depth).join(" / ")] = 0;
        });
        records.forEach((record) => {
          if (!extra(record) || !column.matchesRecord(record, { skip })) return;
          const values = [...new Set(valuesAt(record, group.field))];
          values.forEach((value) => { counts[value] = (counts[value] || 0) + 1; });
          if (!by.length) return;
          const keys = new Set();
          values.forEach((value) => {
            const path = paths.get(value) || [];
            for (let depth = 1; depth <= Math.min(path.length, by.length); depth += 1) keys.add(path.slice(0, depth).join(" / "));
          });
          keys.forEach((key) => { totals[key] = (totals[key] || 0) + 1; });
        });
        setCounts(group.id, counts);
        if (by.length) column.setGroupCounts(group.id, totals);
      });
    };

    // The pinned title row hides what sits under it, so a field tabbed into view must stop below it
    // (WCAG 2.2 Focus Not Obscured): the panel's scroll padding follows the title row's real height.
    const padForHeader = () => aside.style.setProperty("--filter-header-height", `${header.offsetHeight}px`);
    padForHeader();
    if (window.ResizeObserver) new ResizeObserver(padForHeader).observe(header);

    Object.defineProperty(column, "filterState", { get: snapshot, configurable: true });
    column.setCounts = setCounts;
    column.reset = reset;
    // For a group whose options are {"app": true}: the app supplies the choices once it has them (data it fetched
    // or worked out), as [{ value, label, count?, path?, parent?, hidden? }]. The group is drawn again with what is
    // chosen kept; a chosen value that is not among the new choices is dropped.
    // Counts shown beside a nested group's name, keyed by its path ("Place" or "Place / Districts").
    column.setGroupCounts = (groupId, counts) => {
      groupCounts[groupId] = counts;
      controls[groupId]?.refresh?.();
    };
    // A whole group the current view does not use (a time range while a report sets its own dates). The group stays
    // on screen, dimmed and out of the tab order, and keeps what it holds.
    column.setDisabled = (groupId, disabled) => {
      if (!fieldsets.has(groupId)) return;
      if (disabled) disabledGroups.add(groupId);
      else disabledGroups.delete(groupId);
      fieldsets.get(groupId).disabled = Boolean(disabled);
    };
    column.setOptions = (groupId, options) => {
      const group = groups.find((one) => one.id === groupId);
      if (!group) return;
      group.list = options.map((option) => ({ count: null, path: [], parent: "", hidden: false, ...option, value: String(option.value) }));
      if (isMany(group)) state.groups[groupId] = state.groups[groupId].filter((value) => group.list.some((option) => option.value === value));
      else if (group.type === "radio" || group.type === "select") {
        if (state.groups[groupId] !== "" && !group.list.some((option) => option.value === state.groups[groupId])) state.groups[groupId] = defaultFor(group);
      }
      const fresh = buildGroup(group);
      fresh.disabled = disabledGroups.has(groupId);
      fieldsets.get(groupId).replaceWith(fresh);
      fieldsets.set(groupId, fresh);
      toggle.dataset.filterActive = String(activeCount());
      writeAddress();
    };
    column.setResults = setResults;
    // The app sets a choice itself (for example a hidden "Report dates" choice). It updates the column, the
    // address and the active count, and sends no change, so an app's own change handler cannot loop.
    column.setValue = (groupId, value) => {
      if (!controls[groupId]) return;
      state.groups[groupId] = value;
      controls[groupId].sync();
      toggle.dataset.filterActive = String(activeCount());
      writeAddress();
    };
    toggle.dataset.filterActive = String(activeCount());
    setupFilterToggles([toggle]);
    column.dispatchEvent(new CustomEvent("marin-filter-ready", { bubbles: true, detail: { state: snapshot() } }));
  }

  // A file that will not load shows a short message the person can act on, announced as an alert, with a Retry.
  function drawFilterColumn(column) {
    if (column.dataset.filterDrawn) return;
    column.dataset.filterDrawn = "true";
    renderFilterColumn(column).catch((error) => {
      column.dataset.filterError = error.message;
      console.error(`Filter column: ${error.message}`);
      const alert = document.createElement("div");
      alert.className = "app-alert app-alert--danger";
      alert.setAttribute("role", "alert");
      const text = document.createElement("p");
      text.textContent = "Could not load the filters.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "action-button";
      retry.textContent = "Retry";
      retry.addEventListener("click", () => {
        column.removeAttribute("data-filter-error");
        column.removeAttribute("data-filter-drawn");
        column.replaceChildren();
        drawFilterColumn(column);
      });
      alert.append(text, retry);
      column.replaceChildren(alert);
    });
  }
  document.querySelectorAll("[data-filter-column]").forEach(drawFilterColumn);
  // A column added to the page later (an app that draws its pages from templates as the address changes) is drawn
  // as it arrives. One that leaves with its page takes its work with it.
  new MutationObserver((records) => {
    records.forEach((record) => record.addedNodes.forEach((node) => {
      if (node.nodeType !== 1) return;
      if (node.matches("[data-filter-column]")) drawFilterColumn(node);
      node.querySelectorAll("[data-filter-column]").forEach(drawFilterColumn);
    }));
  }).observe(document.body, { childList: true, subtree: true });

  // ---- Shared copy, download, file reading and text cleaning ----------------------------------
  // Apps call these instead of writing their own, so the same fixes (no page styles in a copied
  // heading, a byte-order mark in a CSV, Windows-1252 files read correctly) reach every app.

  /** Put `html` and `text` on the clipboard through the browser's copy event. Nothing is rendered,
   * so no fonts, sizes, colors or bold weights from this page come along: a CMS pastes plain
   * <h2> and <li> and applies its own look. A text box holds the selection the browser needs to
   * fire the event (Safari and Firefox do not fire it with nothing selected). */
  function copyViaCopyEvent(html, text) {
    const holder = document.createElement("textarea");
    holder.value = text || " ";
    holder.setAttribute("readonly", "");
    holder.setAttribute("aria-hidden", "true");
    holder.tabIndex = -1;
    holder.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    const previousFocus = document.activeElement;
    document.body.appendChild(holder);
    holder.select();
    const onCopy = (event) => {
      if (html != null) event.clipboardData.setData("text/html", html);
      event.clipboardData.setData("text/plain", text ?? "");
      event.preventDefault();
    };
    document.addEventListener("copy", onCopy, { once: true });
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    document.removeEventListener("copy", onCopy);
    document.body.removeChild(holder);
    if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    return copied;
  }

  /** Copy rich text: HTML for a visual editor, plain text for everything else. Tries the browser's
   * copy event first, because it puts exactly the HTML given on the clipboard (the asynchronous
   * Clipboard API sanitizes it, and an app found a title losing its link that way), then the
   * asynchronous Clipboard API. Resolves true when copied. */
  async function copyRich(text, html) {
    if (copyViaCopyEvent(html, text)) return true;
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/plain": new Blob([text], { type: "text/plain" }),
            "text/html": new Blob([html], { type: "text/html" }),
          }),
        ]);
        return true;
      } catch {
        // Neither route worked: the caller shows its manual-copy box.
      }
    }
    return false;
  }

  /** Copy plain text. Resolves true when copied. */
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return copyViaCopyEvent(null, text);
    }
  }

  const DOWNLOAD_TYPES = Object.freeze({
    csv: "text/csv", tsv: "text/tab-separated-values", txt: "text/plain", html: "text/html",
    md: "text/markdown", json: "application/json", svg: "image/svg+xml", png: "image/png",
    ics: "text/calendar", geojson: "application/geo+json",
  });

  /** Save a file. `content` is a string, Blob or typed array; `type` defaults from the file name.
   * Text files are UTF-8, and a CSV gets a byte-order mark so Excel reads accents and apostrophes
   * correctly (pass bom: false to leave it off). */
  function downloadFile({ content, name, type, bom } = {}) {
    if (!name) throw new Error("marinDownload needs a file name.");
    const extension = String(name).split(".").pop().toLowerCase();
    const mime = type || DOWNLOAD_TYPES[extension] || "application/octet-stream";
    const isText = typeof content === "string";
    const withBom = isText && bom !== false && (bom === true || mime.startsWith("text/csv") || extension === "csv");
    const parts = withBom && !content.startsWith("﻿") ? ["﻿", content] : [content];
    const blob = content instanceof Blob ? content : new Blob(parts, { type: isText && !/charset=/.test(mime) ? `${mime};charset=utf-8` : mime });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = name;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Decode bytes as text. Valid UTF-8 is read as UTF-8; anything else (a file saved from Excel, where
   * a curly apostrophe is one byte) is read as Windows-1252. A byte-order mark is dropped.
   * Returns { text, encoding }. The text never holds a replacement character made by this step. */
  function decodeText(input) {
    const bytes = input instanceof ArrayBuffer ? new Uint8Array(input) : input;
    try {
      return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^﻿/, ""), encoding: "utf-8" };
    } catch {
      return { text: new TextDecoder("windows-1252").decode(bytes), encoding: "windows-1252" };
    }
  }

  /** Read a File or Blob as text (see decodeText). Resolves { text, encoding }. */
  async function readText(file) {
    return decodeText(await file.arrayBuffer());
  }

  // Text that was read with the wrong encoding shows up as these sequences (UTF-8 bytes read as Windows-1252).
  const MOJIBAKE = Object.freeze([
    [/â€™|â€˜/g, "'"],
    [/â€œ|â€\u009d|â€�/g, '"'],
  ]);

  /** Plain characters for output that goes to a CMS, a URL or a CSV: curly quotes become straight,
   * non-breaking and zero-width characters are normalized or dropped, text read with the wrong
   * encoding is repaired, and a replacement character between two letters becomes an apostrophe
   * (any other is dropped). Opt in: an app that shows text keeps its typographic quotes. */
  function cleanText(value) {
    if (typeof value !== "string") return value;
    let text = value;
    for (const [pattern, plain] of MOJIBAKE) text = text.replace(pattern, plain);
    return text
      .replace(/(\p{L})�(\p{L})/gu, "$1'$2")
      .replace(/�/g, "")
      .replace(/[‘’‚‛′`´]/g, "'")
      .replace(/[“”„″]/g, '"')
      .replace(/…/g, "...")
      .replace(/[   ]/g, " ")
      .replace(/[​‌‍⁠﻿]/g, "");
  }

  // ---- Upload: a Browse files button, drop anywhere on the page, one set of messages ----------------
  const UPLOAD_MESSAGES = Object.freeze({
    type: (accept) => `Unsupported file type. Upload ${accept}.`,
    size: (bytes) => `That file is too large. The limit is ${bytes >= 1048576 ? `${Math.round((bytes / 1048576) * 10) / 10} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`}.`,
    first: (name) => `More than one file was dropped. Using the first file: ${name}.`,
  });

  function acceptList(accept) {
    return accept.map((item) => item.toLowerCase().replace(/^(?!\.)/, "."));
  }

  function joinWords(items) {
    if (items.length <= 1) return items.join("");
    if (items.length === 2) return `${items[0]} or ${items[1]}`;
    return `${items.slice(0, -1).join(", ")}, or ${items[items.length - 1]}`;
  }

  /** Wire a file upload.
   *
   *   marinUpload({
   *     button,           // the Browse files button
   *     input,            // the hidden <input type="file">
   *     accept: [".csv", ".xlsx"],   // allowed extensions
   *     maxBytes,         // optional size limit per file
   *     multiple,         // true: pass every file; default false: pass the first
   *     onFile(file),     // called with each accepted file (onFiles(files) once for all of them, if given)
   *     onMessage(text),  // called with a short plain-language message to show in the page's status line
   *     overlay,          // true (default) shows a full-page "Drop a file" layer while dragging
   *   })
   *
   * Drop works anywhere on the page. Returns { open() } to open the file chooser from code. */
  function marinUpload(options) {
    const { button, input, onFile, onFiles, onMessage, accept = [], maxBytes = 0, multiple = false } = options;
    const extensions = acceptList(accept);
    const say = (text) => typeof onMessage === "function" && onMessage(text);
    let overlay = null;
    if (options.overlay !== false) {
      overlay = document.createElement("div");
      overlay.className = "upload-drop-overlay";
      overlay.setAttribute("aria-hidden", "true");
      const inner = document.createElement("div");
      inner.className = "upload-drop-overlay__inner";
      inner.textContent = multiple ? "Drop files to upload" : "Drop a file to upload";
      overlay.append(inner);
      document.body.append(overlay);
    }
    const showOverlay = (on) => overlay && (overlay.dataset.active = on ? "true" : "false");

    function accepted(files) {
      const ok = [];
      for (const file of files) {
        const name = String(file.name || "").toLowerCase();
        if (extensions.length && !extensions.some((ext) => name.endsWith(ext))) {
          say(UPLOAD_MESSAGES.type(joinWords(extensions)));
          continue;
        }
        if (maxBytes && file.size > maxBytes) {
          say(UPLOAD_MESSAGES.size(maxBytes));
          continue;
        }
        ok.push(file);
      }
      return ok;
    }

    function receive(fileList, fromDrop) {
      const files = Array.from(fileList || []);
      if (!files.length) return;
      let chosen = files;
      if (!multiple && files.length > 1) {
        chosen = [files[0]];
        if (fromDrop) say(UPLOAD_MESSAGES.first(files[0].name));
      }
      const good = accepted(chosen);
      if (!good.length) return;
      if (typeof onFiles === "function") onFiles(good);
      if (typeof onFile === "function") good.forEach((file) => onFile(file));
    }

    const open = () => input.click();
    button?.addEventListener("click", open);
    input.addEventListener("change", () => {
      receive(input.files, false);
      input.value = "";
    });

    const hasFiles = (event) => event.dataTransfer && Array.from(event.dataTransfer.types || []).includes("Files");
    window.addEventListener("dragenter", (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      showOverlay(true);
    });
    window.addEventListener("dragover", (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      showOverlay(true);
    });
    window.addEventListener("dragleave", (event) => {
      if (!hasFiles(event)) return;
      if (event.clientX <= 0 || event.clientY <= 0 || event.clientX >= window.innerWidth || event.clientY >= window.innerHeight) showOverlay(false);
    });
    window.addEventListener("drop", (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      showOverlay(false);
      receive(event.dataTransfer.files, true);
    });
    return { open };
  }

  window.marinUpload = marinUpload;

  window.marinCopyRich = copyRich;
  window.marinCopyText = copyText;
  window.marinDownload = downloadFile;
  window.marinDecodeText = decodeText;
  window.marinReadText = readText;
  window.marinCleanText = cleanText;

  // ---- The text, HTML and Markdown of a page or a part of one -----
  // Every Copy and Download button offers the same three formats, in the same order: Text, HTML, Markdown. For a page made
  // of ordinary headings, paragraphs, lists, tables and links, marinContentFormats(root) reads them from the page. The
  // output is clean (no classes, styles or scripts), so it pastes into a CMS or Word without the page's look. A page whose
  // content is data (a note, a report) builds its own three strings and gives them to <marin-actions> as `formats`.
  const FORMAT_SKIP = "marin-actions, .doc-updated, .heading-anchor, script, style, nav, [hidden], [data-no-copy]";

  /** { text, html, markdown } of `root`. `extraSkip` is a selector for parts to leave out (the shell already leaves out
   * <marin-actions>, .doc-updated, .heading-anchor, nav, script, style and [data-no-copy]). */
  function contentFormats(root, extraSkip) {
    const SKIP = extraSkip ? `${FORMAT_SKIP}, ${extraSkip}` : FORMAT_SKIP;
    const BLOCKS = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "P", "UL", "OL", "TABLE", "DL", "BLOCKQUOTE", "PRE", "DIV", "SECTION", "ASIDE"]);

    function absolute(href) {
      try {
        return new URL(href, document.baseURI).href;
      } catch {
        return href;
      }
    }

    // A <br> is marked while the text is read, so collapsing spaces keeps it. A paragraph keeps its line breaks; a heading,
    // list item or table cell turns each one into a space.
    function clean(text, keepBreaks = false) {
      const collapsed = text.replace(/\s+/g, " ");
      return (keepBreaks ? collapsed.replace(/ ?\u0001 ?/g, "  \n") : collapsed.replace(/\u0001/g, " ").replace(/\s+/g, " ")).trim();
    }

    // ---- Markdown -------------------------------------------------------------------------------------

    function inline(node) {
      let out = "";
      node.childNodes.forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          out += child.textContent.replace(/\s+/g, " ");
        } else if (child.nodeType === Node.ELEMENT_NODE && !child.matches(SKIP)) {
          const text = inline(child);
          switch (child.tagName) {
            case "STRONG":
            case "B":
              out += text.trim() ? `**${text.trim()}**` : text;
              break;
            case "EM":
            case "I":
              out += text.trim() ? `*${text.trim()}*` : text;
              break;
            case "CODE":
              out += `\`${text}\``;
              break;
            case "A":
              out += child.getAttribute("href") ? `[${text.trim()}](${absolute(child.getAttribute("href"))})` : text;
              break;
            case "BR":
              out += "\u0001";
              break;
            case "INPUT":
              out += child.type === "checkbox" ? (child.checked ? "[x] " : "[ ] ") : "";
              break;
            default:
              out += text;
          }
        }
      });
      return out;
    }

    function listToMarkdown(list, depth) {
      const lines = [];
      let n = 0;
      Array.from(list.children).forEach((item) => {
        if (item.tagName !== "LI") return;
        n += 1;
        const marker = list.tagName === "OL" ? `${n}.` : "-";
        const nested = Array.from(item.children).filter((c) => c.tagName === "UL" || c.tagName === "OL");
        const own = document.createElement("div");
        Array.from(item.childNodes).forEach((c) => {
          if (!nested.includes(c)) own.append(c.cloneNode(true));
        });
        lines.push(`${"  ".repeat(depth)}${marker} ${clean(inline(own))}`);
        nested.forEach((sub) => lines.push(listToMarkdown(sub, depth + 1)));
      });
      return lines.join("\n");
    }

    function tableToMarkdown(table) {
      const rows = Array.from(table.rows).map((row) => Array.from(row.cells).map((cell) => clean(inline(cell)).replace(/\\/g, "\\\\").replace(/\|/g, "\\|")));
      if (!rows.length) return "";
      const width = Math.max(...rows.map((r) => r.length));
      const pad = (r) => Array.from({ length: width }, (_, i) => r[i] ?? "");
      const lines = [`| ${pad(rows[0]).join(" | ")} |`, `| ${Array.from({ length: width }, () => "---").join(" | ")} |`];
      rows.slice(1).forEach((r) => lines.push(`| ${pad(r).join(" | ")} |`));
      return lines.join("\n");
    }

    function blockToMarkdown(el, out) {
      if (el.matches(SKIP)) return;
      const tag = el.tagName;
      if (/^H[1-6]$/.test(tag)) {
        out.push(`${"#".repeat(Number(tag[1]))} ${clean(inline(el))}`);
      } else if (tag === "P") {
        const text = clean(inline(el), true);
        if (text) out.push(text);
      } else if (tag === "UL" || tag === "OL") {
        out.push(listToMarkdown(el, 0));
      } else if (tag === "TABLE") {
        out.push(tableToMarkdown(el));
      } else if (tag === "DL") {
        Array.from(el.children).forEach((c) => {
          if (c.tagName === "DT") out.push(`**${clean(inline(c))}**`);
          else if (c.tagName === "DD") out.push(clean(inline(c)));
        });
      } else if (tag === "BLOCKQUOTE") {
        out.push(clean(inline(el)).replace(/^/, "> "));
      } else {
        // A wrapper (section, div, aside): read what is inside it.
        let loose = document.createElement("p");
        const flush = () => {
          const text = clean(inline(loose), true);
          if (text) out.push(text);
          loose = document.createElement("p");
        };
        Array.from(el.childNodes).forEach((child) => {
          if (child.nodeType === Node.ELEMENT_NODE && BLOCKS.has(child.tagName)) {
            flush();
            blockToMarkdown(child, out);
          } else if (child.nodeType === Node.ELEMENT_NODE && child.matches(SKIP)) {
            // left out
          } else {
            loose.append(child.cloneNode(true));
          }
        });
        flush();
      }
    }

    function toMarkdown() {
      const out = [];
      Array.from(root.children).forEach((child) => blockToMarkdown(child, out));
      return out.filter(Boolean).join("\n\n") + "\n";
    }

    // ---- Text and HTML --------------------------------------------------------------------------------

    // Plain text: the Markdown without its marks. Links keep their address in brackets.
    function toText() {
      return toMarkdown()
        .replace(/^#{1,6} /gm, "")
        .replace(/\[([^\]]*)\]\(([^)]+)\)/g, "$1 ($2)")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/(^|[^*])\*([^*]+)\*/g, "$1$2")
        .replace(/^\| (?:---(?: \| ---)*) \|\n/gm, "")
        .replace(/^\| (.*) \|$/gm, (_, row) => row.split(" | ").join("\t"))
        .replace(/`([^`]+)`/g, "$1");
    }

    const ALLOWED = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "P", "UL", "OL", "LI", "A", "STRONG", "EM", "B", "I", "CODE", "TABLE", "THEAD", "TBODY", "TR", "TH", "TD", "DL", "DT", "DD", "BR", "BLOCKQUOTE"]);

    function cleanNode(node, into) {
      node.childNodes.forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          into.append(document.createTextNode(child.textContent));
        } else if (child.nodeType === Node.ELEMENT_NODE && !child.matches(SKIP)) {
          if (child.tagName === "INPUT") {
            into.append(document.createTextNode(child.type === "checkbox" ? (child.checked ? "[x] " : "[ ] ") : ""));
          } else if (ALLOWED.has(child.tagName)) {
            const copy = document.createElement(child.tagName);
            if (child.tagName === "A" && child.getAttribute("href")) copy.setAttribute("href", absolute(child.getAttribute("href")));
            if (child.tagName === "TH" && child.getAttribute("scope")) copy.setAttribute("scope", child.getAttribute("scope"));
            cleanNode(child, copy);
            into.append(copy);
          } else {
            cleanNode(child, into);
          }
        }
      });
    }

    function toHtml() {
      const holder = document.createElement("div");
      cleanNode(root, holder);
      return holder.innerHTML
        .replace(/>\s+</g, "><")
        .replace(/ {2,}/g, " ")
        .replace(/\s+<\/(h[1-6]|li|p|td|th|dt|dd)>/g, "</$1>")
        .replace(/<(h[1-6]|li|p|td|th|dt|dd)>\s+/g, "<$1>")
        .trim();
    }


    return { text: toText(), html: toHtml(), markdown: toMarkdown() };
  }

  window.marinContentFormats = contentFormats;

  // ---- Action buttons: <marin-actions> -------------------------------------------------------------------------------
  // One component draws every Compare, Copy, Download, Share, Bookmark, Print, RSS and Expand button, in one order, with one set
  // of words, messages, sizes and keyboard behavior. An app says what it wants and what it acts on:
  //   <marin-actions context="page" for="article.content" file-name="road-maintenance"></marin-actions>
  // Script that builds cards calls marinActions(container, { context: "card", for: card, item, url }). The rules are
  // "Action buttons" in docs/components.md. A page has one page group (a search home page has none): the shell adds one when the app has none.
  const ACTION_ORDER = Object.freeze(["compare", "copy", "download", "share", "bookmark", "print", "rss", "expand"]);
  const ACTION_CONTEXTS = Object.freeze({
    // Copy: Text, HTML and Markdown for words, and JSON last for data. Download: Text, HTML and Markdown for words, and CSV and
    // JSON for data. A page of words with one table or chart offers its CSV and JSON too.
    page: { actions: ACTION_ORDER, label: "Page actions", copy: ["text", "html", "markdown"], download: ["text", "html", "markdown", "csv", "json"] },
    results: { actions: ["copy", "download", "share", "bookmark", "rss", "expand"], label: "List actions", copy: ["text", "html", "markdown", "json"], download: ["csv", "json"] },
    card: { actions: ["copy", "download", "share"], label: "Actions", copy: ["text", "html", "markdown"], download: [] },
    table: { actions: ["copy", "download", "expand"], label: "Table actions", copy: ["tsv", "html", "markdown", "json"], download: ["csv", "json"] },
    chart: { actions: ["copy", "download", "expand"], label: "Chart actions", copy: ["image", "text", "markdown", "json"], download: ["png", "svg", "csv", "json"] },
    image: { actions: ["copy", "download", "expand"], label: "Image actions", copy: ["image"], download: ["original"] },
    presentation: { actions: ["copy", "download", "print", "expand"], label: "Presentation actions", copy: ["text", "markdown"], download: ["html"] },
    map: { actions: ["copy", "download", "expand"], label: "Map actions", copy: ["text", "markdown", "json"], download: ["csv", "geojson"] },
    section: { actions: ["copy", "share"], label: "Section actions", copy: ["text", "html", "markdown"], download: [] },
    event: { actions: ["copy", "download"], label: "Event actions", copy: ["text", "markdown"], download: ["ics"] },
  });
  const ACTION_FORMATS = Object.freeze({
    text: { label: "Text", ext: "txt" }, html: { label: "HTML", ext: "html" }, markdown: { label: "Markdown", ext: "md" },
    tsv: { label: "Text", ext: "tsv" }, csv: { label: "CSV", ext: "csv" }, json: { label: "JSON", ext: "json" },
    image: { label: "Image", ext: "png" }, png: { label: "PNG", ext: "png" }, svg: { label: "SVG", ext: "svg" },
    original: { label: "Original file", ext: "" }, citation: { label: "Citation", ext: "txt" },
    ics: { label: "Calendar file", ext: "ics" }, geojson: { label: "GeoJSON", ext: "geojson" },
  });
  // Format names read as words in a sentence ("Copy image"), except names that are written as they are.
  const formatWord = (format) => {
    const label = (ACTION_FORMATS[format] || { label: format }).label;
    return ["text", "tsv", "image", "original", "citation", "ics"].includes(format) ? label.toLowerCase() : label;
  };

  // Compare: what marinRecordPage sets when a page lets people compare the things in its list (null otherwise).
  let comparing = null;
  // The card whose message shows now.
  let cardSpoke = null;

  // Every word an action says, in one place. A success is short; a failure says what went wrong and what to do.
  const ACTION_MESSAGES = Object.freeze({
    copied: (format, item) => {
      if (format === "image") return item ? `Image of ${item} copied.` : "Image copied.";
      if (["text", "html", "markdown", "tsv"].includes(format)) return `Copied ${item ? `${item} ` : ""}as ${formatWord(format)}.`;
      return `${(ACTION_FORMATS[format] || { label: format }).label}${item ? ` of ${item}` : ""} copied.`;
    },
    copyFailed: "Couldn't copy. Select the text below and copy it yourself.",
    imageCopyFailed: "Couldn't copy the image. Download it instead.",
    downloaded: (format) => (format === "original" ? "File downloaded." : `${(ACTION_FORMATS[format] || { label: format }).label} file downloaded.`),
    downloadFailed: (canCopy) => (canCopy ? "Couldn't download the file. Try again, or use Copy instead." : "Couldn't download the file. Try again."),
    linkCopied: (item) => (item ? `Link to ${item} copied.` : "Link copied."),
    linkCopyFailed: "Couldn't copy the link. Select it below and copy it yourself.",
    email: "Opening your email app. If nothing opened, use Copy link.",
    shareFailed: "Couldn't open sharing. Link copied instead.",
    printFailed: "Couldn't open printing. Use your browser's Print command.",
    expanded: "Fullscreen. Press Escape to exit.",
    collapsed: "Exited fullscreen.",
    picked: (item, count, max) => `${item} added to Compare (${count} of ${max}).`,
    unpicked: (item) => `${item} removed from Compare.`,
    pickedMost: (item, max) => `${max} is the most you can compare. Remove one to add ${item}.`,
  });

  /** The steps to bookmark this page in the browser the person is using. No browser lets a page add a bookmark itself. */
  function bookmarkSteps() {
    const agent = navigator.userAgent || "";
    const platform = navigator.userAgentData?.platform || navigator.platform || "";
    const touchMac = /Mac/i.test(platform) && navigator.maxTouchPoints > 1;
    if (/iPhone|iPad|iPod/i.test(agent) || touchMac) return "Tap Share, then Add Bookmark.";
    if (/Android/i.test(agent)) return "Tap the menu, then the star.";
    if (/Mac/i.test(platform)) return "Press Command and D to bookmark this page.";
    if (/Win|Linux|CrOS|X11/i.test(platform) || /Windows|Linux|CrOS/i.test(agent)) return "Press Control and D to bookmark this page.";
    return "Use your browser's menu to bookmark this page.";
  }

  // Expand: one element at a time opens at the size of the screen, with its own action buttons still in it. The browser's
  // fullscreen is used where there is one; otherwise the element covers the page and looks the same. It is a modal dialog
  // while open: Tab goes round inside it, Escape closes it, and focus goes back to the button that opened it.
  const EXPAND_FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
  let expandedElement = null;
  let expandOpener = null;

  function expandName(element) {
    const caption = element.querySelector("caption, figcaption, h2, h3");
    const heading = document.querySelector("main h1");
    return `Fullscreen: ${(caption && caption.textContent.trim()) || (heading && heading.textContent.trim()) || document.title}`;
  }

  function drawExpandButton(button, open) {
    const word = open ? "Exit fullscreen" : "Fullscreen";
    button.replaceChildren(createLucideIcon(open ? "minimize" : "maximize"));
    button.setAttribute("aria-label", word);
    button.title = word;
  }

  function syncExpandButtons() {
    document.querySelectorAll('[data-marin-action="expand"]').forEach((button) => {
      drawExpandButton(button, expandedElement !== null && button.marinExpandTarget === expandedElement);
    });
  }

  function closeExpanded(say) {
    if (!expandedElement) return;
    const element = expandedElement;
    if (document.fullscreenElement === element && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    element.classList.remove("is-expanded");
    ["role", "aria-modal", "aria-label"].forEach((name) => element.removeAttribute(name));
    if (element.dataset.marinExpandTabindex !== "kept") element.removeAttribute("tabindex");
    delete element.dataset.marinExpandTabindex;
    document.documentElement.classList.remove("has-expanded");
    const back = expandOpener;
    expandedElement = null;
    expandOpener = null;
    syncExpandButtons();
    if (back && back.isConnected) {
      back.focus();
      (say || back.marinSay)?.(ACTION_MESSAGES.collapsed);
    }
  }

  function openExpanded(element, button) {
    if (expandedElement) closeExpanded();
    expandedElement = element;
    expandOpener = button;
    element.setAttribute("role", "dialog");
    element.setAttribute("aria-modal", "true");
    element.setAttribute("aria-label", expandName(element));
    element.dataset.marinExpandTabindex = element.hasAttribute("tabindex") ? "kept" : "added";
    if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
    element.classList.add("is-expanded");
    document.documentElement.classList.add("has-expanded");
    if (element.requestFullscreen) {
      element.requestFullscreen()
        // Closed before the browser finished going fullscreen: leave it again, so the page and the browser agree.
        .then(() => {
          if (expandedElement !== element && document.fullscreenElement === element) document.exitFullscreen().catch(() => {});
        })
        .catch(() => {}); // refused: it still covers the page
    }
    syncExpandButtons();
    button.focus();
    button.marinSay?.(ACTION_MESSAGES.expanded);
  }

  document.addEventListener("fullscreenchange", () => {
    if (expandedElement && document.fullscreenElement !== expandedElement) closeExpanded();
  });
  document.addEventListener("keydown", (event) => {
    if (!expandedElement) return;
    if (event.key === "Escape") {
      // A menu open inside closes first; the next Escape closes the fullscreen.
      if (expandedElement.querySelector(".menu-toggle[aria-expanded='true']")) return;
      closeExpanded();
      return;
    }
    if (event.key !== "Tab") return;
    const items = [...expandedElement.querySelectorAll(EXPAND_FOCUSABLE)].filter((el) => !el.closest("[hidden]") && el.getClientRects().length > 0);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (!expandedElement.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
    else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  // Built-in formats read from the element the group acts on. An app adds or replaces any format with `formats`.
  function tableOf(root) {
    return root ? (root.matches("table") ? root : root.querySelector("table")) : null;
  }
  function tableRows(table) {
    return [...table.rows].map((row) => [...row.cells].map((cell) => cell.innerText.replace(/\s+/g, " ").trim()));
  }
  // A chart drawn by marincharts.js: its rows, picture and SVG file come from the chart itself.
  function nativeChartOf(root) {
    if (!root) return null;
    const el = root.matches(".marin-chart") ? root : root.querySelector(".marin-chart");
    return el?.marinChart?.data ? el.marinChart : null;
  }
  // The rows Text (tab-separated), CSV and JSON are made from: the table in `root`, else its chart's data.
  // A chart group offers them as soon as its chart box is there; pressed before the chart is drawn, it says so.
  function dataRowsOf(root) {
    const native = nativeChartOf(root);
    if (native) return native.rows();
    const table = tableOf(root);
    if (table) return tableRows(table);
    throw Object.assign(new Error("No table or chart data."), { marinMessage: "The chart is not drawn yet. Try again in a moment." });
  }
  const hasData = (root, context) => Boolean(nativeChartOf(root) || tableOf(root) || (context === "chart" && root?.querySelector("[data-chart]")));
  const markdownCell = (value) => String(value).replace(/\\/g, "\\\\").replace(/\|/g, "\\|");
  function rowsToMarkdown(rows) {
    const [head, ...body] = rows;
    return [`| ${head.map(markdownCell).join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...body.map((row) => `| ${row.map(markdownCell).join(" | ")} |`)].join("\n");
  }
  const csvCell = (value) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  function canvasOf(root) {
    return root ? (root.matches("canvas") ? root : root.querySelector("canvas")) : null;
  }
  function imageOf(root) {
    return root ? (root.matches("img") ? root : root.querySelector("img")) : null;
  }
  function svgOf(root) {
    // Never an icon: not the action buttons' own, a link's or the shell's.
    if (!root) return null;
    if (root.matches("svg")) return root;
    return [...root.querySelectorAll("svg:not(.link-context-icon):not([data-shell-icon])")].find((svg) => !svg.closest("marin-actions, button, a")) || null;
  }
  function pngOf(root) {
    const native = nativeChartOf(root);
    if (native) return native.picture();
    const canvas = canvasOf(root);
    if (canvas) return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob)));
    const img = imageOf(root);
    if (!img) return Promise.resolve(null);
    const draw = document.createElement("canvas");
    draw.width = img.naturalWidth;
    draw.height = img.naturalHeight;
    try {
      draw.getContext("2d").drawImage(img, 0, 0);
      return new Promise((resolve) => draw.toBlob((blob) => resolve(blob)));
    } catch {
      return Promise.resolve(null);
    }
  }
  const BUILT_IN_FORMATS = Object.freeze({
    text: { has: (root) => Boolean(root), make: (root, skip) => contentFormats(root, skip).text },
    html: { has: (root) => Boolean(root), make: (root, skip) => contentFormats(root, skip).html },
    // A chart's Markdown is its words, then its data as a table.
    markdown: {
      has: (root) => Boolean(root),
      make: (root, skip) => {
        const words = contentFormats(root, skip).markdown;
        const native = nativeChartOf(root);
        return native ? [words.trim(), rowsToMarkdown(native.rows())].filter(Boolean).join("\n\n") : words;
      },
    },
    tsv: { has: hasData, make: (root) => dataRowsOf(root).map((row) => row.join("\t")).join("\n") },
    csv: { has: hasData, make: (root) => dataRowsOf(root).map((row) => row.map(csvCell).join(",")).join("\r\n") },
    json: {
      has: hasData,
      make: (root) => {
        const [head = [], ...rows] = dataRowsOf(root);
        return JSON.stringify(rows.map((row) => Object.fromEntries(head.map((name, i) => [name || `Column ${i + 1}`, row[i] ?? ""]))), null, 2);
      },
    },
    image: { has: (root, context) => Boolean(canvasOf(root) || imageOf(root) || nativeChartOf(root) || (context === "chart" && root?.querySelector("[data-chart]"))), make: (root) => pngOf(root) },
    png: { has: (root, context) => Boolean(canvasOf(root) || imageOf(root) || nativeChartOf(root) || (context === "chart" && root?.querySelector("[data-chart]"))), make: (root) => pngOf(root) },
    svg: {
      has: (root, context) => Boolean(nativeChartOf(root) || svgOf(root) || (context === "chart" && root?.querySelector("[data-chart]"))),
      make: (root) => nativeChartOf(root)?.svgText() || new XMLSerializer().serializeToString(svgOf(root)),
    },
    original: {
      has: (root) => Boolean(imageOf(root)?.currentSrc || imageOf(root)?.src),
      make: async (root) => {
        const response = await fetch(imageOf(root).currentSrc || imageOf(root).src);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.blob();
      },
    },
  });

  let actionCount = 0;

  // A chart drawn after its buttons: draw the buttons again, so they offer the chart's picture and data.
  document.addEventListener("marin-chart-drawn", (event) => {
    document.querySelectorAll("marin-actions").forEach((group) => {
      if (group.isConnected && group.dataset.rendered && group.target?.contains(event.target)) group.render();
    });
  });

  class MarinActions extends HTMLElement {
    static get observedAttributes() {
      return ["context", "actions", "for", "copy", "download", "feed", "expand", "item", "url", "share-title", "file-name", "label", "skip"];
    }

    constructor() {
      super();
      this.marinOptions = {};
    }

    connectedCallback() {
      this.render();
    }

    attributeChangedCallback() {
      if (this.isConnected && this.dataset.rendered) this.render();
    }

    /** Extra or replacement formats: { csv: () => string|Blob|Promise, citation: "…" }. */
    set formats(value) {
      this.marinOptions.formats = value || {};
      if (this.isConnected) this.render();
    }

    get formats() {
      return this.marinOptions.formats || {};
    }

    option(name, attribute = name) {
      return this.marinOptions[name] ?? this.getAttribute(attribute);
    }

    get context() {
      const value = this.option("context");
      if (value && !ACTION_CONTEXTS[value]) componentWarning(this, `Unknown context "${value}"; using "page".`);
      return ACTION_CONTEXTS[value] ? value : "page";
    }

    resolve(value) {
      if (!value) return null;
      if (value instanceof Element) return value;
      try {
        return this.closest(value) || document.querySelector(value);
      } catch {
        componentWarning(this, `"${value}" is not a selector.`);
        return null;
      }
    }

    get target() {
      const given = this.resolve(this.option("for"));
      if (given) return given;
      if (this.context === "card") return this.closest(".app-card, li, article");
      if (this.context === "section") return this.closest("section");
      return null;
    }

    get item() {
      return this.option("item") || "";
    }

    get shareUrl() {
      const given = this.option("url");
      // A page with no real address (about:blank, a test) cannot resolve a relative link: keep it as written.
      if (given) { try { return new URL(given, document.baseURI).href; } catch { return given; } }
      if (this.context === "section" && this.target?.id) return `${location.href.split("#")[0]}#${this.target.id}`;
      return location.href;
    }

    get shareTitle() {
      return this.option("shareTitle", "share-title") || this.item || document.title;
    }

    get fileName() {
      const name = this.option("fileName", "file-name");
      if (name) return name;
      const words = (this.item || document.querySelector("main h1")?.textContent || document.title || "page").toLowerCase();
      return words.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page";
    }

    formatList(kind) {
      const given = this.marinOptions[kind] ?? this.getAttribute(kind);
      const list = Array.isArray(given) ? given : given != null ? String(given).split(/\s+/).filter(Boolean) : [...ACTION_CONTEXTS[this.context][kind]];
      if (given == null) {
        // An app's own extra format (Citation) joins the end of the menu it belongs to.
        const extras = this.formats[`${kind}:extra`] || [];
        extras.forEach((format) => { if (!list.includes(format)) list.push(format); });
      }
      const root = this.target;
      // A page's own CSV and JSON are for a page with one table or chart: with more, they would hold only the first.
      const several = this.context === "page" && root && root.querySelectorAll("table, canvas").length > 1;
      return list.filter((format) => format in this.formats
        || (BUILT_IN_FORMATS[format]?.has(root, this.context) && !(several && ["csv", "json"].includes(format))));
    }

    /** An app's own format can be described: { label, as, fileName, make }. `label` is its words in the menu ("CSV, Programs"),
     * `as` the kind it is (csv, json…) for its file extension and message, `fileName` its file's name without the extension. */
    described(format) {
      const own = this.formats[format];
      return own && typeof own === "object" && !(own instanceof Blob) && typeof own.make === "function" ? own : null;
    }

    kindOf(format) {
      return this.described(format)?.as || format;
    }

    labelOf(format) {
      return this.described(format)?.label || ACTION_FORMATS[format]?.label || format;
    }

    async produce(format) {
      const described = this.described(format);
      if (described) return described.make(format);
      const own = this.formats[format];
      if (own !== undefined) return typeof own === "function" ? own(format) : own;
      return BUILT_IN_FORMATS[format].make(this.target, this.option("skip"));
    }

    /** Every message is beside the buttons that were pressed: in a long list, anywhere else can be far out of sight. One card
     * speaks at a time. */
    clearMessages() {
      const before = cardSpoke;
      cardSpoke = this.context === "card" ? this : null;
      [this, before].forEach((group) => {
        group?.querySelectorAll(":scope > .action-messages > p").forEach((line) => { line.replaceChildren(); });
        group?.querySelector(":scope > .action-copy-box")?.remove();
      });
    }

    say(...message) {
      this.clearMessages();
      const line = this.querySelector(":scope > .action-messages > .action-status");
      if (line) line.append(...message);
      else { const status = document.querySelector("#app-status-message"); if (status) status.replaceChildren(...message); }
    }

    /** What Compare did, and once two are picked, the way to the comparison. */
    sayPicked(message) {
      const link = comparing.picks.length > 1 ? [" ", recordElement("a", { href: comparing.address() }, comparing.label())] : [];
      this.say(message, ...link);
    }

    fail(message, textToCopy, boxLabel = "Text to copy") {
      this.clearMessages();
      const line = this.querySelector(":scope > .action-messages > .action-status--alert");
      if (!line) {
        const status = document.querySelector("#app-status-message");
        revealInsertedStatus(status);
        if (status) status.textContent = message;
        return;
      }
      line.append(createLucideIcon("circle-alert"), Object.assign(document.createElement("span"), { textContent: message }));
      if (textToCopy == null) return;
      const box = document.createElement("div");
      box.className = "action-copy-box";
      const id = `action-copy-box-${++actionCount}`;
      const label = Object.assign(document.createElement("label"), { htmlFor: id, textContent: boxLabel });
      const area = Object.assign(document.createElement("textarea"), { id, readOnly: true, rows: 4, value: String(textToCopy) });
      box.append(label, area);
      this.append(box);
      area.focus();
      area.select();
    }

    render() {
      const context = this.context;
      const settings = ACTION_CONTEXTS[context];
      const wanted = this.marinOptions.actions ?? this.getAttribute("actions");
      const asked = wanted ? (Array.isArray(wanted) ? wanted : String(wanted).split(/\s+/).filter(Boolean)) : settings.actions;
      asked.filter((name) => !ACTION_ORDER.includes(name)).forEach((name) => componentWarning(this, `Unknown action "${name}".`));
      const copyFormats = this.formatList("copy");
      const downloadFormats = this.formatList("download");
      const feed = this.option("feed");
      const expandTarget = this.hasAttribute("expand") || this.marinOptions.expand
        ? this.resolve(this.option("expand")) || this.parentElement
        : null;
      // On a card, Compare picks the thing. In the list's own group it opens the comparison, once two are picked.
      const cardId = context === "card" ? this.closest("[data-card]")?.dataset.card : undefined;
      const opensCompare = comparing !== null && comparing.group === this && comparing.picks.length > 1;
      const file = this.option("file");
      const works = {
        compare: opensCompare || (comparing !== null && cardId !== undefined),
        copy: copyFormats.length > 0,
        download: downloadFormats.length > 0 || Boolean(file),
        share: true,
        bookmark: context !== "card" && context !== "section",
        print: true,
        rss: Boolean(feed),
        expand: Boolean(expandTarget),
      };
      const actions = ACTION_ORDER.filter((name) => (asked.includes(name) || (name === "compare" && opensCompare)) && works[name]);
      const item = this.item;
      const named = (verb, rest = "") => (item ? `${verb} ${item}${rest}` : `${verb}${rest}`);
      // One format: a plain button named for it ("Copy image", "Download PNG"; on a card "Copy Road maintenance as text").
      const word = (format) => (this.described(format) ? this.labelOf(format) : formatWord(format));
      const single = (verb, format) => (item ? `${verb} ${item} as ${word(format)}` : `${verb} ${word(format)}`);

      const group = document.createElement("div");
      group.className = "action-group";
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", this.option("label") || (item ? `Actions for ${item}` : settings.label));

      const button = (action, name, icon) => {
        const element = document.createElement("button");
        element.type = "button";
        element.className = "action-button";
        element.dataset.marinAction = action;
        element.setAttribute("aria-label", name);
        element.title = name;
        element.append(createLucideIcon(icon));
        element.marinSay = (message) => this.say(message);
        return element;
      };

      const menu = (action, name, icon, items) => {
        const holder = document.createElement("div");
        holder.className = "menu";
        const toggle = button(action, name, icon);
        toggle.classList.add("menu-toggle");
        const panelId = `${action}-actions-${++actionCount}`;
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-controls", panelId);
        toggle.append(createLucideIcon("chevron-down", "menu-toggle__caret"));
        const panel = document.createElement("div");
        panel.id = panelId;
        panel.className = "menu-panel";
        panel.hidden = true;
        panel.append(...items);
        holder.append(toggle, panel);
        return holder;
      };

      const menuItem = (words, run, attributes = {}) => {
        const element = document.createElement("button");
        element.type = "button";
        element.dataset.buttonKind = "menu-item";
        Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
        element.textContent = words;
        element.addEventListener("click", run);
        return element;
      };

      actions.forEach((action) => {
        if (action === "compare" && cardId !== undefined) {
          const pick = button("compare", named("Compare"), "scale");
          pick.dataset.compareId = cardId;
          comparing.show(pick);
          pick.addEventListener("click", () => comparing.toggle(cardId, item || "Item", (message) => this.sayPicked(message)));
          group.append(pick);
        } else if (action === "compare") {
          const link = document.createElement("a");
          link.className = "action-button";
          link.dataset.marinAction = "compare";
          link.href = comparing.address();
          link.title = comparing.label();
          link.setAttribute("aria-label", link.title);
          link.append(createLucideIcon("scale"));
          group.append(link);
        } else if (action === "download" && file) {
          const link = document.createElement("a");
          link.className = "action-button";
          link.dataset.marinAction = "download";
          link.href = file;
          link.download = "";
          link.title = named("Download");
          link.setAttribute("aria-label", link.title);
          link.append(createLucideIcon("download"));
          group.append(link);
        } else if (action === "copy") {
          const run = (format) => () => this.copy(format);
          if (copyFormats.length === 1) {
            const only = button("copy", single("Copy", copyFormats[0]), "copy");
            only.dataset.format = copyFormats[0];
            only.addEventListener("click", run(copyFormats[0]));
            group.append(only);
          } else {
            group.append(menu("copy", named("Copy", ", choose a format"), "copy",
              copyFormats.map((format) => menuItem(this.labelOf(format), run(format), { "data-format": format }))));
          }
        } else if (action === "download") {
          const run = (format) => () => this.download(format, copyFormats.length > 0);
          if (downloadFormats.length === 1) {
            const only = button("download", single("Download", downloadFormats[0]), "download");
            only.dataset.format = downloadFormats[0];
            only.addEventListener("click", run(downloadFormats[0]));
            group.append(only);
          } else {
            group.append(menu("download", named("Download", ", choose a format"), "download",
              downloadFormats.map((format) => menuItem(this.labelOf(format), run(format), { "data-format": format }))));
          }
        } else if (action === "share") {
          const items = [menuItem("Copy link", () => this.copyLink(), { "data-share": "link" })];
          const email = document.createElement("a");
          email.dataset.share = "email";
          email.href = `mailto:?subject=${encodeURIComponent(this.shareTitle)}&body=${encodeURIComponent(this.shareUrl)}`;
          // The words say what the link does on their own (WCAG 2.4.9), not just "Email".
          email.textContent = item ? `Email a link to ${item}` : "Email a link to this page";
          email.addEventListener("click", () => {
            email.href = `mailto:?subject=${encodeURIComponent(this.shareTitle)}&body=${encodeURIComponent(this.shareUrl)}`;
            this.say(ACTION_MESSAGES.email);
          });
          items.push(email);
          if (typeof navigator.share === "function" && window.matchMedia?.("(pointer: coarse)").matches) {
            items.push(menuItem("More ways to share", () => this.nativeShare(), { "data-share": "more" }));
          }
          group.append(menu("share", named("Share", ", choose how"), "share-2", items));
        } else if (action === "bookmark") {
          const bookmark = button("bookmark", "Bookmark this page", "bookmark");
          bookmark.addEventListener("click", () => this.say(bookmarkSteps()));
          group.append(bookmark);
        } else if (action === "print") {
          const print = button("print", "Print or save as PDF", "printer");
          print.addEventListener("click", () => {
            this.clearMessages();
            try {
              window.print();
            } catch (error) {
              console.error("[Marin App Shell] Print:", error);
              this.fail(ACTION_MESSAGES.printFailed);
            }
          });
          group.append(print);
        } else if (action === "rss") {
          const link = document.createElement("a");
          link.className = "action-button";
          link.dataset.marinAction = "rss";
          link.href = feed;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.type = "application/rss+xml";
          link.setAttribute("aria-label", "RSS feed (opens in a new tab)");
          link.title = "RSS feed";
          link.append(createLucideIcon("rss"));
          group.append(link);
        } else if (action === "expand") {
          const expand = button("expand", "Fullscreen", "maximize");
          expand.marinExpandTarget = expandTarget;
          expand.addEventListener("click", () => {
            this.clearMessages();
            if (expandedElement === expandTarget) closeExpanded((message) => this.say(message));
            else openExpanded(expandTarget, expand);
          });
          drawExpandButton(expand, expandedElement === expandTarget);
          group.append(expand);
        }
      });

      const messages = document.createElement("div");
      messages.className = "action-messages";
      const status = document.createElement("p");
      status.className = "action-status";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      const alert = document.createElement("p");
      alert.className = "action-status action-status--alert";
      alert.setAttribute("role", "alert");
      messages.append(status, alert);

      this.replaceChildren(...(actions.length ? [group] : []), messages);
      this.dataset.rendered = "true";
      group.querySelectorAll(".menu").forEach(wireMenu);
    }

    async copy(name) {
      this.clearMessages();
      const item = this.item;
      const format = this.kindOf(name);
      let content;
      try {
        content = await this.produce(name);
      } catch (error) {
        // A format that cannot be made yet says what to do ("Select a row first.") through error.marinMessage.
        if (error?.marinMessage) { this.fail(error.marinMessage); return; }
        console.error(`[Marin App Shell] Copy ${name}:`, error);
        content = null;
      }
      if (format === "image") {
        let copied = false;
        if (content instanceof Blob && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
          try {
            await navigator.clipboard.write([new ClipboardItem({ [content.type || "image/png"]: content })]);
            copied = true;
          } catch (error) {
            console.error("[Marin App Shell] Copy image:", error);
          }
        }
        if (copied) this.say(ACTION_MESSAGES.copied(format, item));
        else this.fail(ACTION_MESSAGES.imageCopyFailed);
        return;
      }
      if (content == null) {
        this.fail(ACTION_MESSAGES.copyFailed, "");
        return;
      }
      // A list's Copy starts with its results line, so what is pasted says what it holds: "24 results / District 1".
      // The app gives `count` (a number or a function) when it copies fewer than the line counts (the picked items).
      const results = ["page", "results"].includes(this.context) ? resultsLineFor(this) : null;
      const given = results ? this.option("count") : null;
      const copiedCount = typeof given === "function" ? given() : given;
      const header = results ? results.lineText(copiedCount == null || copiedCount === "" ? results.count : Number(copiedCount)) : "";
      const headed = (body, kind) => {
        if (!header) return body;
        if (kind === "html") return `${Object.assign(document.createElement("p"), { textContent: header }).outerHTML}\n${body}`;
        return `${header}\n\n${body}`;
      };
      const text = ["text", "html", "markdown"].includes(format) ? headed(String(content), format) : String(content);
      let copied;
      if (format === "text" && name === "text") {
        const own = this.formats.html;
        const html = headed(own !== undefined ? String(typeof own === "function" ? await own("html") : own) : this.target ? contentFormats(this.target, this.option("skip")).html : String(content), "html");
        copied = await copyRich(text, html);
      } else {
        copied = await copyText(text);
      }
      if (copied) this.say(ACTION_MESSAGES.copied(format, item));
      else this.fail(ACTION_MESSAGES.copyFailed, text);
    }

    async download(given, canCopy) {
      this.clearMessages();
      const format = this.kindOf(given);
      try {
        const content = await this.produce(given);
        if (content == null) throw new Error("Nothing to download.");
        let name = `${this.described(given)?.fileName || this.fileName}.${ACTION_FORMATS[format]?.ext || format}`;
        if (format === "original") {
          const source = imageOf(this.target);
          name = decodeURIComponent((source?.currentSrc || source?.src || "").split(/[?#]/)[0].split("/").pop() || "") || this.fileName;
        }
        downloadFile({ content, name, type: content instanceof Blob ? content.type || undefined : undefined });
        this.say(ACTION_MESSAGES.downloaded(format));
      } catch (error) {
        if (error?.marinMessage) { this.fail(error.marinMessage); return; }
        console.error(`[Marin App Shell] Download ${given}:`, error);
        this.fail(ACTION_MESSAGES.downloadFailed(canCopy));
      }
    }

    async copyLink() {
      this.clearMessages();
      const url = this.shareUrl;
      if (await copyText(url)) this.say(ACTION_MESSAGES.linkCopied(this.item));
      else this.fail(ACTION_MESSAGES.linkCopyFailed, url, "Link to copy");
    }

    async nativeShare() {
      this.clearMessages();
      try {
        await navigator.share({ title: this.shareTitle, url: this.shareUrl });
      } catch (error) {
        if (error?.name === "AbortError") return; // the person closed the share sheet: nothing to say
        console.error("[Marin App Shell] Share:", error);
        const url = this.shareUrl;
        if (await copyText(url)) this.say(ACTION_MESSAGES.shareFailed);
        else this.fail(ACTION_MESSAGES.linkCopyFailed, url, "Link to copy");
      }
    }
  }

  if (!customElements.get("marin-actions")) customElements.define("marin-actions", MarinActions);
  componentDefinitions.push(["marin-actions", MarinActions]);

  /** Draw or update a group of action buttons from script. `container` is a <marin-actions> to update, or the element
   * to add one to. Options: context, for (element or selector), item, url, shareTitle, fileName, feed, expand (element
   * or selector), label, actions, copy, download (lists), formats ({ csv: () => …, "copy:extra": ["citation"] }; a format may be
   * described as { label, as, fileName, make }). */
  function marinActions(container, options = {}) {
    const element = container instanceof MarinActions ? container : document.createElement("marin-actions");
    element.marinOptions = { ...element.marinOptions, ...options };
    if (options.context) element.setAttribute("context", options.context);
    if (element === container) element.render();
    else container.append(element);
    return element;
  }
  window.marinActions = marinActions;

  // ---- Sort ------------------------------------------------------------------------------------------------------------
  // <marin-sort> draws the Sort group of a list's toolbar: icon buttons, one pressed. It keeps the choice in the address
  // (?sort=), says "Sorted by Name, A to Z." to screen readers, sends a `marin-sort` event and, when the list's items carry
  // the values (data-sort-name, data-sort-value, data-sort-date or data-sort-{key}), sorts them itself. See "Sort" in
  // docs/components.md.
  const SORT_CHOICES = Object.freeze({
    newest: { icon: "calendar-arrow-down", label: () => "Newest first", by: "date", order: -1 },
    oldest: { icon: "calendar-arrow-up", label: () => "Oldest first", by: "date", order: 1 },
    high: { icon: "arrow-down-wide-narrow", label: (field) => `${field}, high to low`, by: "value", order: -1 },
    low: { icon: "arrow-up-narrow-wide", label: (field) => `${field}, low to high`, by: "value", order: 1 },
    az: { icon: "arrow-down-a-z", label: () => "Name, A to Z", by: "name", order: 1 },
    za: { icon: "arrow-down-z-a", label: () => "Name, Z to A", by: "name", order: -1 },
  });
  // "Sorted by name, A to Z." and "Sorted newest first." The first word goes lower case unless it is an acronym ("CSV").
  const sortMessage = (label) => {
    const words = /^[A-Z][a-z]/.test(label) ? label.charAt(0).toLowerCase() + label.slice(1) : label;
    return /^\S+ first$/.test(words) ? `Sorted ${words}.` : `Sorted by ${words}.`;
  };
  const compareSortValues = (a, b) => {
    const numberA = Number(a);
    const numberB = Number(b);
    if (a !== "" && b !== "" && Number.isFinite(numberA) && Number.isFinite(numberB)) return numberA - numberB;
    return a.localeCompare(b, "en", { numeric: true, sensitivity: "base" });
  };

  /** Keep `value` as `name` in the address (left out when it is `fallback`), leaving every other parameter and the hash. */
  function rememberInAddress(name, value, fallback) {
    const params = new URLSearchParams(location.search);
    if (!value || value === fallback) params.delete(name);
    else params.set(name, value);
    const query = params.toString();
    history.replaceState(history.state, "", `${location.pathname}${query ? `?${query}` : ""}${location.hash}`);
  }

  class MarinSort extends HTMLElement {
    static get observedAttributes() {
      return ["choices", "for", "field", "label", "default", "param"];
    }

    constructor() {
      super();
      this.marinOptions = {};
    }

    connectedCallback() {
      if (!this.dataset.rendered) this.marinValue = this.fromAddress();
      this.render();
      if (this.marinValue !== this.defaultKey) this.sortTarget();
    }

    attributeChangedCallback() {
      if (this.isConnected && this.dataset.rendered) this.render();
    }

    option(name, attribute = name) {
      return this.marinOptions[name] ?? this.getAttribute(attribute);
    }

    get param() {
      return this.option("param") || "sort";
    }

    /** The choices as { key, label, icon, by, order }, in the order given. An app's own: { key, label, icon, by?, order? }. */
    get choices() {
      const given = this.option("choices");
      const list = Array.isArray(given) ? given : String(given || "").split(/\s+/).filter(Boolean);
      const field = this.option("field") || "Value";
      return list.map((choice) => {
        if (choice && typeof choice === "object") {
          if (!choice.key || !choice.label) { componentWarning(this, "A choice needs a key and a label."); return null; }
          return { by: choice.key, order: 1, icon: "list-ordered", ...choice };
        }
        const preset = SORT_CHOICES[choice];
        if (!preset) { componentWarning(this, `Unknown sort choice "${choice}".`); return null; }
        return { key: choice, label: preset.label(field), icon: preset.icon, by: preset.by, order: preset.order };
      }).filter(Boolean);
    }

    get defaultKey() {
      const choices = this.choices;
      const given = this.option("default");
      return choices.some((choice) => choice.key === given) ? given : choices[0]?.key || "";
    }

    fromAddress() {
      const asked = new URLSearchParams(location.search).get(this.param);
      return this.choices.some((choice) => choice.key === asked) ? asked : this.defaultKey;
    }

    /** The pressed choice's key. Setting it presses that choice and keeps it in the address, without a message or event. */
    get value() {
      return this.marinValue || this.defaultKey;
    }

    set value(key) {
      if (!this.choices.some((choice) => choice.key === key)) return;
      this.marinValue = key;
      this.press();
      rememberInAddress(this.param, key, this.defaultKey);
      this.sortTarget();
    }

    labelOf(key = this.value) {
      return this.choices.find((choice) => choice.key === key)?.label || "";
    }

    press() {
      this.querySelectorAll(":scope > .action-group > [data-sort]").forEach((button) => {
        button.setAttribute("aria-pressed", String(button.dataset.sort === this.value));
      });
    }

    /** Sort the list the group is for, when its items carry the values. Otherwise the app sorts on `marin-sort`. */
    sortTarget() {
      const target = this.option("for");
      let list = null;
      try { list = target instanceof Element ? target : target ? document.querySelector(target) : null; } catch { componentWarning(this, `"${target}" is not a selector.`); }
      const choice = this.choices.find((one) => one.key === this.value);
      if (!list || !choice) return;
      const items = [...list.children];
      const attribute = `data-sort-${choice.by}`;
      if (!items.length || !items.every((item) => item.hasAttribute(attribute))) return;
      items.sort((a, b) => choice.order * compareSortValues(a.getAttribute(attribute), b.getAttribute(attribute)));
      list.append(...items);
    }

    choose(key) {
      if (key === this.value) return;
      this.marinValue = key;
      this.press();
      rememberInAddress(this.param, key, this.defaultKey);
      this.sortTarget();
      const status = this.querySelector(":scope > .sort-status");
      if (status) status.textContent = sortMessage(this.labelOf(key));
      this.dispatchEvent(new CustomEvent("marin-sort", { bubbles: true, detail: { key, label: this.labelOf(key) } }));
    }

    render() {
      const choices = this.choices;
      if (!choices.some((choice) => choice.key === this.marinValue)) this.marinValue = this.defaultKey;
      const group = document.createElement("div");
      group.className = "action-group";
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", this.option("label") || "Sort");
      choices.forEach((choice) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "action-button";
        button.dataset.sort = choice.key;
        button.setAttribute("aria-label", choice.label);
        button.title = choice.label;
        button.setAttribute("aria-pressed", String(choice.key === this.value));
        button.append(createLucideIcon(choice.icon));
        button.addEventListener("click", () => this.choose(choice.key));
        group.append(button);
      });
      // The list itself shows the new order; the words are for screen readers.
      const status = document.createElement("p");
      status.className = "sort-status visually-hidden";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      this.replaceChildren(...(choices.length ? [group] : []), status);
      this.dataset.rendered = "true";
    }
  }

  if (!customElements.get("marin-sort")) customElements.define("marin-sort", MarinSort);
  componentDefinitions.push(["marin-sort", MarinSort]);

  /** Draw or update a Sort group from script. `container` is a <marin-sort> to update, or the element to add one to.
   * Options: choices (keys of the shell's set, or { key, label, icon, by, order } for an app's own), for, field, label,
   * default, param. */
  function marinSort(container, options = {}) {
    const element = container instanceof MarinSort ? container : document.createElement("marin-sort");
    element.marinOptions = { ...element.marinOptions, ...options };
    if (element === container) {
      if (!element.choices.some((choice) => choice.key === element.marinValue) || options.choices) element.marinValue = element.fromAddress();
      element.render();
      if (element.marinValue !== element.defaultKey) element.sortTarget();
    } else container.append(element);
    return element;
  }
  window.marinSort = marinSort;

  // ---- Results line ----------------------------------------------------------------------------------------------------
  // <marin-results> draws the line above a list of results: "Last updated" when the app gives a time, then the count and
  // only the choices that narrow it. The filter column gives the count (setResults) and the choices (its own labels and
  // defaults), so an app writes no words of its own. See "Results line" in docs/components.md.
  //
  //   Last updated: Dec 9, 11:28 AM
  //   24 results / District 1 / Past week
  //
  // A screen reader hears "24 results, filtered by Subjects: District 1, Time ranges: Past week." The slashes are not read.
  const RESULTS_MOST_VALUES = 3;
  const resultsCount = (n) => `${Number(n).toLocaleString("en-US")} ${n === 1 ? "result" : "results"}`;
  // A choice with many values is cut at three: "a, b, c, +2 more".
  const resultsValues = (values) => (values.length > RESULTS_MOST_VALUES
    ? `${values.slice(0, RESULTS_MOST_VALUES).join(", ")}, +${values.length - RESULTS_MOST_VALUES} more`
    : values.join(", "));

  class MarinResults extends HTMLElement {
    static get observedAttributes() {
      return ["updated", "shown", "total"];
    }

    constructor() {
      super();
      this.marinCount = null;
      this.marinFilters = [];
      this.marinMessage = "";
      // How long the line waits for changes to stop before it is said: a search box sets a longer pause for typing.
      this.sayPause = 150;
    }

    connectedCallback() {
      this.render();
    }

    attributeChangedCallback() {
      if (this.isConnected && this.dataset.rendered) this.render();
    }

    /** The count and the choices that narrow it ([{ label, values }]). `lead` is said before them ("Filters reset. "). */
    show(count, filters = [], lead = "") {
      this.marinCount = count;
      this.marinFilters = filters.filter((one) => one && one.values && one.values.length);
      this.marinMessage = "";
      // The whole list is in: the first-batch words go.
      this.removeAttribute("shown");
      this.removeAttribute("total");
      this.render();
      const narrowed = this.marinFilters.map((one, index) => `${index ? ", " : ", filtered by "}${one.label}: ${resultsValues(one.values)}`).join("");
      this.say(`${lead}${resultsCount(count)}${narrowed}.`);
    }

    /** Words in place of the count, said too: a load that failed, or a search still on its way. */
    message(text) {
      this.marinCount = null;
      this.marinMessage = text;
      this.render();
      this.say(text);
    }

    /** The count the line shows, or null before there is one. */
    get count() {
      return this.marinCount;
    }

    /** The line as it reads on screen: "24 results / District 1". `count` gives another number (the items copied). */
    lineText(count = this.marinCount) {
      if (count == null) return "";
      return [resultsCount(count), ...this.marinFilters.map((one) => resultsValues(one.values))].join(" / ");
    }

    say(words) {
      window.clearTimeout(this.sayTimer);
      this.sayTimer = window.setTimeout(() => {
        if (!this.marinStatus) return;
        this.marinStatus.textContent = "";
        this.marinStatus.textContent = words;
      }, this.sayPause);
    }

    updatedLine() {
      const value = this.getAttribute("updated");
      const date = value ? new Date(value) : null;
      if (!date || Number.isNaN(date.getTime())) return null;
      const options = { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
      if (date.getFullYear() !== new Date().getFullYear()) options.year = "numeric";
      const time = document.createElement("time");
      time.dateTime = date.toISOString();
      time.textContent = date.toLocaleString("en-US", options);
      const line = document.createElement("p");
      line.className = "results-updated";
      line.append("Last updated: ", time);
      return line;
    }

    countLine() {
      const span = (className, text, hidden) => {
        const node = document.createElement("span");
        node.className = className;
        if (hidden) node.setAttribute("aria-hidden", "true");
        node.textContent = text;
        return node;
      };
      const line = document.createElement("p");
      line.className = "results-line";
      // After a filter change on a phone, the page can move focus here.
      line.tabIndex = -1;
      const shown = Number(this.getAttribute("shown"));
      const total = Number(this.getAttribute("total"));
      if (this.marinMessage) line.append(this.marinMessage);
      else if (this.marinCount == null && shown && total) {
        line.append(`Showing ${shown.toLocaleString("en-US")} of ${resultsCount(total)}. Loading the rest\u2026`);
      } else if (this.marinCount == null) line.append(loadingMessage());
      else {
        line.append(span("results-count", resultsCount(this.marinCount)));
        // On screen: "24 results / District 1". Read in place: "24 results, filtered by Subjects: District 1".
        this.marinFilters.forEach((filter, index) => {
          line.append(
            span("results-slash", " / ", true),
            span("visually-hidden", `${index ? ", " : ", filtered by "}${filter.label}: `),
            span("results-filter", resultsValues(filter.values))
          );
        });
      }
      return line;
    }

    render() {
      const updated = this.updatedLine();
      // What changed is said once, together, by a status line of its own; "Last updated" stays out of it.
      if (!this.marinStatus) {
        this.marinStatus = document.createElement("p");
        this.marinStatus.className = "visually-hidden";
        this.marinStatus.setAttribute("role", "status");
        this.marinStatus.setAttribute("aria-live", "polite");
        this.marinStatus.setAttribute("aria-atomic", "true");
      }
      const line = this.countLine();
      const hadFocus = this.querySelector(":scope > .results-line") === document.activeElement;
      this.replaceChildren(...(updated ? [updated] : []), line, this.marinStatus);
      if (hadFocus) line.focus({ preventScroll: true });
      this.dataset.rendered = "true";
    }
  }

  if (!customElements.get("marin-results")) customElements.define("marin-results", MarinResults);
  componentDefinitions.push(["marin-results", MarinResults]);

  /** The results line beside a group of buttons (in the same results column), if it is showing a count. */
  function resultsLineFor(element) {
    const column = element.closest(".search-results");
    const line = column?.querySelector("marin-results");
    return line && !line.hidden && !line.closest("[hidden]") && line.count != null ? line : null;
  }

  // Sortable table columns: a <thead> button.sort-button[data-sort-key="foo"] sorts the tbody's rows by their
  // data-sort-foo attribute. The first press sorts A to Z (low to high, oldest first), the next the other way. The
  // header's aria-sort follows, screen readers hear "Sorted by name, A to Z.", the table sends `marin-sort`
  // ({ key, direction }), and on a page with one sortable table and no <marin-sort> the address keeps it (?sort=name-desc).
  // A table whose rows carry no values (an app that draws them from its data) is sorted by the app on `marin-sort`.
  function tableSortWords(button, values, ascending) {
    const filled = values.filter((value) => value !== "");
    const type = button?.dataset.sortType
      || (filled.length && filled.every((value) => /^\d{4}-\d{2}(-\d{2})?/.test(value)) ? "date"
        : filled.length && filled.every((value) => Number.isFinite(Number(value))) ? "number" : "text");
    if (type === "date") return ascending ? "oldest first" : "newest first";
    if (type === "number") return ascending ? "low to high" : "high to low";
    return ascending ? "A to Z" : "Z to A";
  }

  const tableSortButtons = (table) => [...table.querySelectorAll("thead button[data-sort-key]")];
  // The address keeps a table's column only for the one sortable table of a page with no <marin-sort>, so two never share ?sort=.
  const soleSortableTable = (table) => tableSortButtons(table).length > 0 && !document.querySelector("marin-sort")
    && [...document.querySelectorAll("table")].filter((one) => tableSortButtons(one).length).length === 1;

  function sortTableRows(table, announce) {
    const state = table.marinSortState;
    const buttons = tableSortButtons(table);
    const tbody = table.querySelector(":scope > tbody");
    buttons.forEach((button) => button.closest("th")?.setAttribute("aria-sort", button.dataset.sortKey === state.key ? state.direction : "none"));
    const rows = tbody ? [...tbody.children] : [];
    const attribute = `data-sort-${state.key}`;
    const values = rows.length && rows.every((row) => row.hasAttribute(attribute)) ? rows.map((row) => row.getAttribute(attribute)) : null;
    if (values) {
      rows.sort((a, b) => {
        const result = compareSortValues(a.getAttribute(attribute), b.getAttribute(attribute));
        return state.direction === "ascending" ? result : -result;
      });
      tbody.append(...rows);
    }
    if (soleSortableTable(table)) rememberInAddress("sort", state.direction === "descending" ? `${state.key}-desc` : state.key, "");
    // The event goes out on load too (an order from the address), so a table that sorts its own data can follow it.
    table.dispatchEvent(new CustomEvent("marin-sort", { bubbles: true, detail: { key: state.key, direction: state.direction } }));
    if (!announce) return;
    const button = buttons.find((one) => one.dataset.sortKey === state.key);
    let line = table.marinSortStatus;
    if (!line?.isConnected) {
      line = document.createElement("p");
      line.className = "sort-status visually-hidden";
      line.setAttribute("role", "status");
      line.setAttribute("aria-live", "polite");
      (table.closest(".table-scroll") || table).after(line);
      table.marinSortStatus = line;
    }
    line.textContent = sortMessage(`${(button?.textContent || state.key).trim()}, ${tableSortWords(button, values || [], state.direction === "ascending")}`);
  }

  /** Wire a table's sort headers (the shell does every table on the page when it loads; call this for one drawn later, or
   * after drawing its header again: it keeps the column and the direction). `{ reset: true }` forgets them, for a table
   * drawn again with other data. A table that sorts its own data listens for `marin-sort` before calling this. */
  function marinSortTable(table, options = {}) {
    const buttons = tableSortButtons(table);
    if (!buttons.length) return;
    if (options.reset && table.marinSortState?.key) {
      Object.assign(table.marinSortState, { key: null, direction: "ascending" });
      if (soleSortableTable(table)) rememberInAddress("sort", "", "");
      buttons.forEach((button) => button.closest("th")?.setAttribute("aria-sort", "none"));
    }
    const first = !table.marinSortState;
    const state = table.marinSortState || (table.marinSortState = { key: null, direction: "ascending" });
    if (first) {
      const marked = buttons.find((button) => /^(ascending|descending)$/.test(button.closest("th")?.getAttribute("aria-sort") || ""));
      if (marked) Object.assign(state, { key: marked.dataset.sortKey, direction: marked.closest("th").getAttribute("aria-sort") });
      const asked = soleSortableTable(table) ? new URLSearchParams(location.search).get("sort") || "" : "";
      const key = asked.replace(/-desc$/, "");
      if (buttons.some((button) => button.dataset.sortKey === key)) {
        Object.assign(state, { key, direction: asked.endsWith("-desc") ? "descending" : "ascending" });
        sortTableRows(table, false);
      }
      table.addEventListener("click", (event) => {
        const button = event.target.closest("thead button[data-sort-key]");
        if (!button || !table.contains(button)) return;
        const pressed = button.dataset.sortKey;
        Object.assign(state, { direction: state.key === pressed && state.direction === "ascending" ? "descending" : "ascending", key: pressed });
        sortTableRows(table, true);
      });
    }
    if (state.key) tableSortButtons(table).forEach((button) => button.closest("th")?.setAttribute("aria-sort", button.dataset.sortKey === state.key ? state.direction : "none"));
  }
  window.marinSortTable = marinSortTable;
  document.querySelectorAll("table").forEach(marinSortTable);

  // A page whose app placed no page group gets one with Share, Bookmark and Print: on a results page, in the toolbar
  // above the results; otherwise below its H1. A home page with a search box gets none. An app that draws its page group
  // with script marks <main data-page-actions="script">. audit-actions.py lists pages that rely on this.
  function ensurePageActions() {
    const main = document.querySelector("main#main");
    if (!main || main.dataset.pageActions === "script") return;
    if (main.querySelector('marin-actions:not([context]), marin-actions[context="page"]')) return;
    // A home page with a search box has no page actions, and a search results page's are drawn by <marin-search>.
    if (main.querySelector('marin-search:not([mode]), marin-search:is([mode="home"], [mode="page"])')) return;
    const group = document.createElement("marin-actions");
    group.setAttribute("context", "page");
    group.dataset.marinInserted = "";
    // A results page: a .search-layout whose results have a count line. Its buttons share the toolbar with Sort.
    const countLine = main.querySelector(".search-layout .search-results :is(marin-results, .mm-results-summary, [data-filter-results])");
    if (countLine) {
      const results = countLine.closest(".search-results");
      let toolbar = results.querySelector(".action-toolbar");
      if (!toolbar) {
        toolbar = document.createElement("div");
        toolbar.className = "action-toolbar";
        (countLine.closest(".mm-results-summary") || countLine).after(toolbar);
      }
      toolbar.append(group);
      return;
    }
    const heading = main.querySelector("h1");
    if (heading) {
      const after = heading.nextElementSibling?.matches(".doc-updated, .doc-description, .app-description") ? heading.nextElementSibling : heading;
      after.after(group);
    } else {
      const status = main.querySelector(":scope > #app-status-message");
      if (status) status.after(group);
      else main.prepend(group);
    }
  }
  ensurePageActions();

  // ---- Reports: the report model and what is made from it (window.marinReports) ------------------------------------------
  // The core is src/reports-core.js, inlined here by scripts/build.py. It has no DOM access. See docs/reports.md.
  // Marin report core: the report model and everything made from it. No DOM access, so it runs in the browser
// (window.marinReports, inlined into marinos.js by scripts/build.py) and in Node tests (tests/reports-core.test.js).
//
// A report is plain data:
//   { schema: '1.0', title, prepared: 'YYYY-MM-DD' or '', filters, sections: [{ type: 'table', title, head, rows, values?, chart? }],
//     sources: [{ label, url }] }
// `rows` are the text as shown. `values` is the same table with raw numbers for CSV; a cell of it may also be an object
//   { value, margin, min, max }   (each a finite number, each optional)
// for a figure with a margin of error or a one-sided bound ("250,000 or more"). The CSV then has a column for each part
// that the table uses, so the margin and the bound are never lost. Everything shown, copied or saved is made from this
// one object. The model is written up in docs/reports.md.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.marinReports = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SCHEMA = '1.0';
  const MAX = { title: 200, text: 300, columns: 12, rows: 500, sections: 10, sources: 10, json: 4000000, chartLabels: 30, chartSeries: 4, image: 400000 };
  const IMAGE = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\r\n?/g, '\n').trim().slice(0, max || MAX.text);
  const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  // Only web and email links are kept; anything else (javascript:, data:, file:) becomes empty.
  const safeUrl = (v) => {
    const text = clean(v, 2000);
    if (!text) return '';
    try { return ['http:', 'https:', 'mailto:'].indexOf(new URL(text).protocol) >= 0 ? text : ''; } catch (e) { return ''; }
  };
  const isIsoDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + 'T00:00:00Z'));
  const formatDate = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? MONTHS[Number(m[2]) - 1] + ' ' + Number(m[3]) + ', ' + m[1] : ''; };

  // Today in Pacific time, as YYYY-MM-DD.
  const pacificToday = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date || new Date());

  const finite = (n) => typeof n === 'number' && Number.isFinite(n);
  // A raw value: a number, text, or { value, margin, min, max } with at least one finite number (anything else is text).
  function normalizeValue(v) {
    if (finite(v)) return v;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const cell = {};
      ['value', 'margin', 'min', 'max'].forEach((k) => { if (finite(v[k])) cell[k] = v[k]; });
      return Object.keys(cell).length ? cell : '';
    }
    return clean(v);
  }

  function normalizeSection(raw, index, errors) {
    if (!raw || typeof raw !== 'object' || raw.type !== 'table') { errors.push('Section ' + (index + 1) + ' is not a table.'); return null; }
    const head = Array.isArray(raw.head) ? raw.head.slice(0, MAX.columns).map((h) => clean(h)) : [];
    if (!head.length) { errors.push('Section ' + (index + 1) + ' has no columns.'); return null; }
    const rows = (Array.isArray(raw.rows) ? raw.rows : []).slice(0, MAX.rows).map((r) => head.map((_, i) => clean(Array.isArray(r) ? r[i] : '')));
    const section = { type: 'table', title: clean(raw.title, MAX.title), head, rows };
    if (Array.isArray(raw.values)) section.values = raw.values.slice(0, MAX.rows).map((r) => head.map((_, i) => normalizeValue(Array.isArray(r) ? r[i] : '')));
    const chart = normalizeChart(raw.chart);
    if (chart) section.chart = chart;
    return section;
  }

  // A chart is part of a table's section: its numbers, a sentence saying what it shows, and the picture the app drew (a PNG).
  // The picture is what the preview, Copy and Download hold; the numbers and the sentence are kept for text and for reading the file.
  function normalizeChart(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const labels = (Array.isArray(raw.labels) ? raw.labels : []).slice(0, MAX.chartLabels).map((l) => clean(l));
    const series = (Array.isArray(raw.series) ? raw.series : []).slice(0, MAX.chartSeries).map((s) => ({
      name: clean(s && s.name), values: labels.map((_, i) => { const v = s && Array.isArray(s.values) ? s.values[i] : 0; return typeof v === 'number' && Number.isFinite(v) ? v : 0; }),
    }));
    if (!labels.length || !series.length) return null;
    const size = (n) => (Number.isInteger(n) && n > 0 && n <= 2000 ? n : 0);
    const image = typeof raw.image === 'string' && raw.image.length <= MAX.image && IMAGE.test(raw.image) ? raw.image : '';
    return { kind: raw.kind === 'columns' ? 'columns' : 'bars', title: clean(raw.title, MAX.title), summary: clean(raw.summary, MAX.text), labels, series, image, width: size(raw.width), height: size(raw.height) };
  }

  // Makes a clean report from any object, or says why it cannot. { report, errors }.
  function create(input) {
    const errors = [];
    const raw = input && typeof input === 'object' ? input : {};
    const sections = (Array.isArray(raw.sections) ? raw.sections : []).slice(0, MAX.sections).map((s, i) => normalizeSection(s, i, errors)).filter(Boolean);
    if (!sections.length) errors.push('The report has no table.');
    const prepared = isIsoDate(clean(raw.prepared, 10)) ? clean(raw.prepared, 10) : '';
    const sources = (Array.isArray(raw.sources) ? raw.sources : []).slice(0, MAX.sources).map((s) => ({ label: clean(s && s.label, MAX.text), url: safeUrl(s && s.url) })).filter((s) => s.label);
    const report = { schema: SCHEMA, title: clean(raw.title, MAX.title) || 'Report', prepared, filters: clean(raw.filters, MAX.text), sections, sources };
    return { report, errors };
  }

  const tableHtml = (s) => '<table border="1" cellpadding="6" cellspacing="0"' + (s.title ? ' aria-label="' + esc(s.title) + '"' : '') + '><thead><tr>' +
    s.head.map((h, i) => '<th scope="col"' + (i ? ' style="text-align:right"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
    s.rows.map((r) => '<tr>' + r.map((c, i) => (i ? '<td style="text-align:right">' + esc(c) + '</td>' : '<th scope="row">' + esc(c) + '</th>')).join('') + '</tr>').join('') + '</tbody></table>';
  const chartHtml = (s) => {
    const c = s.chart;
    if (!c) return '';
    if (c.image) return '<figure style="margin:1rem 0"><img src="' + esc(c.image) + '" alt="' + esc(c.title + '. ' + c.summary) + '"' + (c.width ? ' width="' + c.width + '" height="' + c.height + '"' : '') + ' style="max-width:100%;height:auto">' + (c.summary ? '<figcaption>' + esc(c.summary) + '</figcaption>' : '') + '</figure>';
    return c.summary ? '<p>' + esc(c.summary) + '</p>' : '';
  };
  const sourceHtml = (r) => (r.sources.length ? '<p>Source: ' + r.sources.map((s) => (s.url ? '<a href="' + esc(s.url) + '">' + esc(s.label) + '</a>' : esc(s.label))).join('; ') + '</p>' : '');

  // The document. Copy, Download and the preview all read this one string. `titleLevel` is the heading level of the title (2 by default).
  function renderHtml(report, options) {
    const h = 'h' + ((options && options.titleLevel) || 2);
    return '<' + h + '>' + esc(report.title) + '</' + h + '>' +
      (report.prepared ? '<p>Prepared ' + esc(formatDate(report.prepared)) + '</p>' : '') +
      (report.filters ? '<p>' + esc(report.filters) + '</p>' : '') +
      report.sections.map((s) => (s.title ? '<h' + (((options && options.titleLevel) || 2) + 1) + '>' + esc(s.title) + '</h' + (((options && options.titleLevel) || 2) + 1) + '>' : '') + chartHtml(s) + tableHtml(s)).join('') + sourceHtml(report);
  }

  function toText(report) {
    const out = [report.title];
    if (report.prepared) out.push('Prepared ' + formatDate(report.prepared));
    if (report.filters) out.push(report.filters);
    report.sections.forEach((s) => { out.push(''); if (s.title) out.push(s.title); if (s.chart && s.chart.summary) out.push('Chart: ' + s.chart.summary); out.push(s.head.join(' | ')); s.rows.forEach((r) => out.push(r.join(' | '))); });
    if (report.sources.length) out.push('', 'Source: ' + report.sources.map((s) => s.label + (s.url ? ' (' + s.url + ')' : '')).join('; '));
    return out.join('\n');
  }

  function toMarkdown(report) {
    const cell = (v) => String(v).replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\n/g, ' '); // the backslash first, so a value cannot undo the escape of the pipe after it
    const out = ['# ' + report.title];
    if (report.prepared) out.push('', 'Prepared ' + formatDate(report.prepared));
    if (report.filters) out.push('', report.filters);
    report.sections.forEach((s) => {
      out.push('');
      if (s.title) out.push('## ' + s.title, '');
      if (s.chart && s.chart.summary) out.push('Chart: ' + s.chart.summary, '');
      out.push('| ' + s.head.map(cell).join(' | ') + ' |', '| ' + s.head.map((_, i) => (i ? '---:' : '---')).join(' | ') + ' |');
      s.rows.forEach((r) => out.push('| ' + r.map(cell).join(' | ') + ' |'));
    });
    if (report.sources.length) out.push('', 'Source: ' + report.sources.map((s) => (s.url ? '[' + s.label + '](' + s.url + ')' : s.label)).join('; '));
    return out.join('\n') + '\n';
  }

  const STANDALONE_CSS = 'body{font-family:system-ui,Segoe UI,Arial,sans-serif;line-height:1.5;max-width:60rem;margin:2rem auto;padding:0 1rem;color:#1f1f1f}' +
    'table{border-collapse:collapse;width:100%;margin:1rem 0}th,td{border:1px solid #767676;padding:.4rem .6rem;vertical-align:top}thead th{background:#f0f0f0;text-align:left}' +
    'a{color:#0b4d8a}h1{font-size:1.6rem}h2{font-size:1.25rem}img{max-width:100%;height:auto}figcaption{font-size:.9rem;color:#555}';
  // A page of its own (no scripts, no outside files), for saving or sending.
  function standaloneHtml(report) {
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(report.title) + '</title><style>' + STANDALONE_CSS + '</style></head><body>' +
      renderHtml(report, { titleLevel: 1 }) + '</body></html>\n';
  }

  // The tables as rows for a CSV: raw numbers when a table has them, otherwise the text. A column whose raw values include
  // { value, margin, min, max } cells becomes a column for each part the table uses ("Name", "Name margin of error",
  // "Name lower bound", "Name upper bound"). With more than one table, each starts with its title on a row of its own and
  // a blank row separates them.
  const PARTS = [['value', ''], ['margin', ' margin of error'], ['min', ' lower bound'], ['max', ' upper bound']];
  function tableCsv(s) {
    const body = s.values || s.rows;
    const used = s.head.map((_, i) => (s.values ? PARTS.filter(([key]) => key !== 'value' && body.some((r) => r[i] && typeof r[i] === 'object' && key in r[i])) : []));
    const head = [];
    s.head.forEach((h, i) => { head.push(h); used[i].forEach(([, suffix]) => head.push(h + suffix)); });
    const rows = body.map((r) => {
      const out = [];
      r.forEach((v, i) => {
        const cell = v && typeof v === 'object' ? v : null;
        out.push(cell ? (finite(cell.value) ? cell.value : '') : v);
        used[i].forEach(([key]) => out.push(cell && finite(cell[key]) ? cell[key] : ''));
      });
      return out;
    });
    return [head, ...rows];
  }

  function csvRows(report) {
    const out = [];
    report.sections.forEach((s, i) => {
      if (report.sections.length > 1) { if (i) out.push([]); out.push([s.title || 'Table ' + (i + 1)]); }
      out.push(...tableCsv(s));
    });
    return out;
  }

  const toJson = (report) => JSON.stringify(report, null, 2) + '\n';
  function parseJson(text) {
    if (typeof text !== 'string' || !text.trim()) return { report: null, errors: ['The file is empty.'] };
    if (text.length > MAX.json) return { report: null, errors: ['The file is too large.'] };
    let data;
    try { data = JSON.parse(text); } catch (e) { return { report: null, errors: ['The file is not a report file.'] }; }
    if (!data || typeof data !== 'object' || data.schema !== SCHEMA) return { report: null, errors: ['The file is not a report file this version can open.'] };
    const made = create(data);
    return made.errors.length ? { report: null, errors: made.errors } : made;
  }

  return { create, renderHtml, toText, toMarkdown, standaloneHtml, csvRows, toJson, parseJson, formatDate, pacificToday, SCHEMA };
});

  // ---- Cards: window.marinCard and window.marinCards ----------------------------------------------------------------------
  // Marin UI's shared/card.js, put here by scripts/build.py. An app's Node build loads the same file as vendor/marinos/card.js.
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

  // ---- The page of a thing: window.marinRecordPage -------------------------------------------------------------------------
  // Draws the page a card opens in place of the list (?place=…), and the comparison (?compare=…), in one layout, and runs the
  // address, the title, focus and Back. The app says what is on the page; the order is the shell's. See "The page of a thing" in
  // docs/components.md.
  const COMPARE_MOST = 3;

  function recordElement(tag, attributes = {}, ...children) {
    const element = document.createElement(tag);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    element.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== ""));
    return element;
  }

  // A value on the page: words, an element, { text, href } for a link, or a list of these.
  function recordValue(value) {
    if (Array.isArray(value)) return value.flatMap(recordValue);
    if (value instanceof Node) return [value];
    if (value && typeof value === "object") return [recordElement("a", { href: value.href }, String(value.text))];
    return value === null || value === undefined || value === "" ? [] : [String(value)];
  }

  function recordTable({ caption, head, rows }) {
    const table = recordElement("table", {},
      recordElement("caption", { class: "visually-hidden" }, caption),
      recordElement("thead", {}, recordElement("tr", {}, head.map((cell) => recordElement("th", { scope: "col" }, recordValue(cell))))),
      recordElement("tbody", {}, rows.map((row) => recordElement("tr", {},
        row.map((cell, index) => (index ? recordElement("td", {}, recordValue(cell)) : recordElement("th", { scope: "row" }, recordValue(cell))))))));
    const box = recordElement("div", { class: "record-page__table" }, table);
    // A box that scrolls sideways can be reached by keyboard (WCAG 2.1.1); one that does not takes no tab stop.
    new ResizeObserver(() => {
      if (box.scrollWidth > box.clientWidth) Object.entries({ tabindex: "0", role: "region", "aria-label": caption }).forEach(([name, value]) => box.setAttribute(name, value));
      else ["tabindex", "role", "aria-label"].forEach((name) => box.removeAttribute(name));
    }).observe(box);
    return box;
  }

  /** options: list, page (elements or selectors), param ("place"), noun (["place", "places"]), find(id) → record, draw(record) →
   * { name, status, facts, sections, related, source, fileName, formats, copy, download }, compare: { name(record), fields }. */
  function marinRecordPage(options) {
    const pick = (value) => (value instanceof Element ? value : document.querySelector(value));
    const list = pick(options.list);
    const page = pick(options.page);
    if (!list || !page) throw new Error("marinRecordPage: the list or the page was not found.");
    const { param, find } = options;
    const [one, many] = options.noun;
    const fields = options.compare?.fields || [];
    const listTitle = document.title;
    const appName = document.querySelector("marin-app-header")?.getAttribute("app-name") || listTitle.split(" | ").pop();
    let listAddress = location.pathname;
    let shown = null; // the address now drawn: "", "place=…" or "compare=…"
    let sections = 0;
    page.classList.add("record-page");

    const compareAddress = (ids) => `${location.pathname}?compare=${ids.map(encodeURIComponent).join(",")}`;
    // The filter column and Sort rewrite the address, and a comma becomes %2C when they do.
    const askedIds = () => (fields.length > 1 ? ((/[?&]compare=([^&]*)/.exec(location.search) || [])[1] || "").split(/,|%2C/i).filter(Boolean).map((id) => {
      try { return decodeURIComponent(id); } catch { return id; }
    }) : []);

    if (fields.length > 1) {
      comparing = {
        picks: askedIds().filter((id) => find(id)).slice(0, COMPARE_MOST),
        label: () => `Compare ${comparing.picks.length} ${many}`,
        group: list.querySelector('marin-actions:not([context]), marin-actions[context="page"], marin-actions[context="results"]'),
        address: () => compareAddress(comparing.picks),
        // A picked toggle shows a check: its color alone is not enough (WCAG 1.4.1).
        show(button) {
          const picked = comparing.picks.includes(button.dataset.compareId);
          if (button.getAttribute("aria-pressed") === String(picked)) return;
          button.setAttribute("aria-pressed", String(picked));
          button.replaceChildren(createLucideIcon(picked ? "check" : "scale"));
        },
        sync() {
          document.querySelectorAll("button[data-compare-id]").forEach(comparing.show);
          comparing.group?.render?.();
        },
        toggle(id, item, say) {
          const { picks } = comparing;
          if (picks.includes(id)) {
            picks.splice(picks.indexOf(id), 1);
            comparing.sync();
            say(ACTION_MESSAGES.unpicked(item));
          } else if (picks.length >= COMPARE_MOST) {
            say(ACTION_MESSAGES.pickedMost(item, COMPARE_MOST));
          } else {
            picks.push(id);
            comparing.sync();
            say(ACTION_MESSAGES.picked(item, picks.length, COMPARE_MOST));
          }
        },
      };
      // Cards drawn before this ran have no Compare yet.
      document.querySelectorAll('marin-actions[context="card"]').forEach((group) => group.render?.());
      comparing.sync();
    }

    // The page has one h1: the thing's name while it shows, the app's name while the list does.
    function headerIsHeading(yes) {
      const title = document.querySelector("marin-app-header .app-title");
      const tag = yes ? "h1" : "p";
      if (!title || title.localName === tag || (yes && !title.dataset.recordPage)) return;
      const swapped = recordElement(tag, { class: title.className });
      if (!yes) swapped.dataset.recordPage = "swapped";
      swapped.append(...title.childNodes);
      title.replaceWith(swapped);
    }

    // Another tab (Reports, About) hides the thing's name with its section, so the app's name is the h1 there.
    const tab = page.closest("[data-tab-section]");
    if (tab) {
      new MutationObserver(() => headerIsHeading(tab.hidden || page.hidden || !page.querySelector("h1")))
        .observe(tab, { attributes: true, attributeFilter: ["hidden"] });
    }

    function section(heading, content) {
      const id = `record-section-${++sections}`;
      return recordElement("section", { "aria-labelledby": id }, recordElement("h2", { id }, heading), content);
    }

    // The name and the buttons, the same on every page.
    function start(name, status, actions, extra) {
      const heading = recordElement("h1", { class: "doc-title", tabindex: "-1" }, name);
      const badge = status?.label ? recordElement("span", { class: "app-status", ...(status.kind ? { "data-status": status.kind } : {}) }, status.label) : null;
      const bar = recordElement("div", { class: "action-toolbar" }, extra);
      page.replaceChildren(recordElement("div", { class: "record-page__head" }, heading, badge), bar);
      const group = document.createElement("marin-actions");
      marinActions(group, { context: "page", for: page, expand: page, fileName: actions.fileName, ...actions });
      bar.prepend(group);
      document.title = `${name} | ${appName}`;
      headerIsHeading(Boolean(page.closest("[hidden]")));
      return heading;
    }

    function drawRecord(record) {
      const spec = options.draw(record);
      const { fileName, formats, copy, download } = spec;
      const actions = Object.fromEntries(Object.entries({ fileName, formats, copy, download }).filter(([, value]) => value !== undefined));
      const heading = start(spec.name, spec.status, actions);
      const facts = (spec.facts || []).map(([label, value]) => [label, recordValue(value)]).filter(([, value]) => value.length);
      if (facts.length) {
        page.append(recordElement("dl", { class: "details" }, facts.flatMap(([label, value]) => [recordElement("dt", {}, label), recordElement("dd", {}, value)])));
      }
      (spec.sections || []).forEach((part) => page.append(section(part.heading,
        part.table ? recordTable({ caption: `${spec.name}: ${part.heading}`, ...part.table }) : recordValue(part.content).map((value) => (value instanceof Node ? value : recordElement("p", {}, value))))));
      if (spec.related?.cards?.length) {
        const cards = recordElement("ul", { class: "search-results-list" });
        cards.innerHTML = window.marinCards(spec.related.cards);
        page.append(section(spec.related.heading, cards));
      }
      const source = recordValue(spec.source);
      if (source.length) page.append(section("Source", source.every((value) => value instanceof HTMLElement && value.matches("p, ul, ol, div, dl")) ? source : recordElement("p", {}, source)));
      return heading;
    }

    function drawCompare(records, ids) {
      const name = `Compare ${many}`;
      const clear = recordElement("button", { type: "button", class: "action-button" }, "Clear comparison");
      clear.addEventListener("click", () => {
        comparing.picks.length = 0;
        cardSpoke?.clearMessages();
        comparing.sync();
        history.pushState(null, "", listAddress);
        route(true);
      });
      const heading = start(name, null, { fileName: `compare-${many.replace(/\W+/g, "-")}` }, clear);
      const title = one.charAt(0).toUpperCase() + one.slice(1);
      page.append(recordTable({
        caption: name,
        head: [title, ...records.map((record, index) => ({ text: options.compare.name(record), href: `${location.pathname}?${param}=${encodeURIComponent(ids[index])}` }))],
        rows: fields.map(([label, value]) => [label, ...records.map((record) => value(record))]),
      }));
      return heading;
    }

    function missing(title, words) {
      const alert = recordElement("p", { role: "alert", tabindex: "-1" }, `${words} `, recordElement("a", { href: location.pathname }, `All ${many}`));
      page.replaceChildren(alert);
      document.title = `${title} | ${appName}`;
      headerIsHeading(true);
      return alert;
    }

    function route(focus, back) {
      const id = new URLSearchParams(location.search).get(param);
      const ids = askedIds();
      const wanted = ids.length ? `compare=${ids.join(",")}` : id === null ? "" : `${param}=${id}`;
      if (wanted === shown) return; // only the hash, the filters or the sort changed
      shown = wanted;
      list.hidden = wanted !== "";
      page.hidden = wanted === "";
      let target = null;
      if (wanted === "") {
        page.replaceChildren();
        document.title = listTitle;
        headerIsHeading(true);
        if (back) target = [...list.querySelectorAll("a[href]")].find((link) => link.getAttribute("href") === back.href);
        if (!target && focus) target = list.querySelector("marin-results .results-line, [data-filter-results], h2, h3");
        if (target && !target.matches("a")) target.setAttribute("tabindex", "-1");
      } else if (ids.length) {
        const found = ids.filter((each) => find(each)).slice(0, COMPARE_MOST);
        target = found.length > 1 ? drawCompare(found.map(find), found) : missing("Nothing to compare", "There is nothing to compare.");
      } else {
        const record = find(id);
        target = record ? drawRecord(record) : missing(`${one.charAt(0).toUpperCase()}${one.slice(1)} not found`, `This ${one} is not in the list.`);
      }
      page.dispatchEvent(new CustomEvent("marin-record-page", { bubbles: true, detail: { id: wanted && !ids.length ? id : null, compare: ids } }));
      if (!focus) return;
      // The browser clears focus, and may scroll, right after a history event, so this comes a moment later.
      setTimeout(() => {
        window.scrollTo(0, wanted === "" && back ? back.y : 0);
        target?.focus({ preventScroll: true });
      }, 0);
    }

    document.addEventListener("click", (event) => {
      const link = event.target.closest?.("a[href]");
      if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target || link.hasAttribute("download")) return;
      const url = new URL(link.href, document.baseURI);
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.hash) return;
      if (!url.searchParams.has(param) && !(fields.length > 1 && url.searchParams.has("compare"))) return;
      event.preventDefault();
      if (!page.hidden && url.search === location.search) return;
      if (shown === "") listAddress = location.pathname + location.search + location.hash;
      history.replaceState({ ...history.state, marinRecord: { href: link.getAttribute("href"), y: window.scrollY } }, "");
      history.pushState(null, "", url.pathname + url.search);
      route(true);
    });
    window.addEventListener("popstate", (event) => route(true, event.state?.marinRecord));

    route(false);
    return {
      route,
      open(id) { history.pushState(null, "", `${location.pathname}?${param}=${encodeURIComponent(id)}`); route(true); },
      /** Newer data has arrived: draws what is open again. The reader stays where they are. */
      refresh() {
        const inside = page.contains(document.activeElement);
        const y = window.scrollY;
        shown = null;
        route(false);
        if (inside) page.querySelector("h1, [role=alert]")?.focus({ preventScroll: true });
        window.scrollTo(0, y);
      },
    };
  }
  window.marinRecordPage = marinRecordPage;

  // ---- Back to the card that was opened --------------------------------------------------------------------------------------
  // For a card whose page is a file of its own, or that the app draws itself. marinRecordPage does its own. A browser that kept
  // the page as it was left (the back/forward cache) has focus where it was already.
  (() => {
    const CARD_LINKS = "[data-card] .app-card__title a[href]";
    const cardLink = (kept) => {
      const links = [...document.querySelectorAll(CARD_LINKS)].filter((link) => link.getAttribute("href") === kept.href && link.checkVisibility?.() !== false);
      return links.find((link) => link.closest("[data-tab-section]")?.id === kept.tab) || links[0];
    };

    window.addEventListener("click", (event) => {
      const link = event.target.closest?.(CARD_LINKS);
      if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || (link.target && link.target !== "_self")) return;
      const tab = link.closest("[data-tab-section]")?.id || "";
      history.replaceState({ ...history.state, marinCard: { href: link.getAttribute("href"), tab, y: window.scrollY } }, "");
    }, true);

    // The list may still be loading, so this waits a few seconds for the card, and stops once the reader does something.
    function returnTo(kept) {
      let tries = 0;
      const stop = new AbortController();
      const timer = setInterval(() => {
        const link = cardLink(kept);
        if (link) {
          window.scrollTo(0, kept.y);
          link.focus({ preventScroll: true });
          const box = link.getBoundingClientRect();
          if (box.bottom < 0 || box.top > innerHeight) link.scrollIntoView({ block: "center" });
        }
        if (link || ++tries > 50) stop.abort();
      }, 100);
      stop.signal.addEventListener("abort", () => clearInterval(timer));
      ["keydown", "pointerdown", "wheel", "popstate"].forEach((type) => window.addEventListener(type, () => stop.abort(), { signal: stop.signal, capture: true }));
    }

    const opened = history.state?.marinCard;
    if (opened && performance.getEntriesByType("navigation")[0]?.type === "back_forward") returnTo(opened);
    window.addEventListener("popstate", (event) => {
      if (event.state?.marinCard && !event.state.marinRecord) returnTo(event.state.marinCard);
    });
  })();

  // ---- Search results that show where the words are -----------------------------------------------------------------
  // A search of document text shows a line of the text under each result with the matched words marked (marinSearchSnippet),
  // and marks the same words on the page the result opens. To a page on this domain the words travel in sessionStorage; to a
  // page on another domain, which cannot read this one's storage, they travel after # (SEARCH_HIT_HASH), which is never sent
  // to a server and is taken out of the address as soon as the shell loads (marinSearchRemember on a press, and the
  // highlighter below on arrival). The rules are "Search results that show where the
  // words are" in Marin UI's docs/components.md; the two classes (mark.search-hit, .search-snippet) are in Marin UI's CSS.
  const SEARCH_HIT_KEY = "marin-search-hit";
  const SEARCH_HIT_HASH = "marin-search=";
  // Words that came after # from another domain: read and taken out of the address at once, before an app reads its own #.
  const searchHitFromHash = (() => {
    const hash = window.location.hash;
    const at = hash.indexOf(SEARCH_HIT_HASH);
    if (at < 0 || (at !== 1 && hash[at - 1] !== "&")) return null;
    const terms = decodeURIComponent(hash.slice(at + SEARCH_HIT_HASH.length).split("&")[0]).split(" ").filter(Boolean);
    const rest = at === 1 ? "" : hash.slice(0, at - 1);
    try {
      history.replaceState(history.state, "", window.location.pathname + window.location.search + rest);
    } catch {
      /* the words stay in the address; nothing else changes */
    }
    // The browser could not go to the section the address names while the words were in it: go there once the page is
    // drawn, unless the highlighter went to a marked word.
    if (rest.length > 1) {
      document.addEventListener("DOMContentLoaded", () => setTimeout(() => {
        if (!document.querySelector("mark.search-hit")) document.getElementById(decodeURIComponent(rest.slice(1)))?.scrollIntoView();
      }), { once: true });
    }
    return terms.length ? { path: window.location.pathname, terms, at: Date.now() } : null;
  })();
  const SEARCH_WORD = /[\p{L}\p{N}]+/gu;
  const searchPlain = (text) => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  /** The words of what a person typed, lower case and without accents: what marinSearchSnippet and marinSearchRemember take. */
  function marinSearchWords(text) {
    return searchPlain(text).split(/[^a-z0-9]+/).filter(Boolean);
  }

  const startsAWord = (word, words) => words.some((w) => searchPlain(word).startsWith(w));

  /** A `span.search-snippet` with about a line of `text` around the first word that starts with a typed word, each such word in a
   * `mark.search-hit`, with an ellipsis on a side that continues. `null` when no word of the text starts with one. */
  function marinSearchSnippet(text, words) {
    const source = String(text || "");
    const first = [...source.matchAll(SEARCH_WORD)].find((m) => startsAWord(m[0], words));
    if (!first) return null;
    let start = Math.max(0, first.index - 60);
    if (start) {
      const gap = source.indexOf(" ", start);
      if (gap > -1 && gap < first.index) start = gap + 1;
    }
    let end = Math.min(source.length, start + 170);
    if (end < source.length) {
      const gap = source.lastIndexOf(" ", end);
      if (gap > first.index) end = gap;
    }
    const part = source.slice(start, end);
    const span = Object.assign(document.createElement("span"), { className: "search-snippet" });
    if (start) span.append("\u2026");
    let at = 0;
    for (const m of part.matchAll(SEARCH_WORD)) {
      if (!startsAWord(m[0], words)) continue;
      span.append(part.slice(at, m.index), Object.assign(document.createElement("mark"), { className: "search-hit", textContent: m[0] }));
      at = m.index + m[0].length;
    }
    span.append(part.slice(at));
    if (end < source.length) span.append("\u2026");
    return span;
  }

  /** Keep the typed words for the page `href` opens (call it when a result is pressed), and return the address to open: `href`
   * itself for a page on this domain, or `href` with the words after # for a page on another domain. */
  function marinSearchRemember(href, words) {
    const url = new URL(href, location.href);
    if (url.origin !== location.origin) {
      const terms = (Array.isArray(words) ? words : []).join(" ");
      if (!terms) return url.href;
      url.hash = `${url.hash.slice(1)}${url.hash.length > 1 ? "&" : ""}${SEARCH_HIT_HASH}${encodeURIComponent(terms)}`;
      return url.href;
    }
    try {
      sessionStorage.setItem(SEARCH_HIT_KEY, JSON.stringify({ path: url.pathname, terms: words, at: Date.now() }));
    } catch {
      /* no storage: no highlight */
    }
    return url.href;
  }

  // On arrival: if the words were kept for this page (and are under two minutes old), mark each word that starts with one inside the
  // page's content ([data-search-highlight], else #start, else #main), scroll to the first mark (or stay at the section the address
  // names), and let Escape clear the marks. Read once; a reload shows none.
  function marinSearchHighlight() {
    let hit = searchHitFromHash;
    try {
      hit = hit || JSON.parse(sessionStorage.getItem(SEARCH_HIT_KEY) || "null");
      sessionStorage.removeItem(SEARCH_HIT_KEY);
    } catch {
      if (!hit) return;
    }
    if (!hit || hit.path !== location.pathname || !Array.isArray(hit.terms) || !hit.terms.length || Date.now() - hit.at > 120000) return;
    const root = document.querySelector("[data-search-highlight]") || document.getElementById("start") || document.getElementById("main");
    if (!root) return;
    const skip = "script, style, nav, aside, marin-actions, .doc-pager, mark, [data-no-copy], search, template";
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement && !n.parentElement.closest(skip) && n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const marks = [];
    for (const node of nodes) {
      const text = node.nodeValue;
      const found = [...text.matchAll(SEARCH_WORD)].filter((m) => startsAWord(m[0], hit.terms));
      if (!found.length) continue;
      const fragment = document.createDocumentFragment();
      let at = 0;
      for (const m of found) {
        fragment.append(text.slice(at, m.index));
        const mark = Object.assign(document.createElement("mark"), { className: "search-hit", textContent: m[0] });
        marks.push(mark);
        fragment.append(mark);
        at = m.index + m[0].length;
      }
      fragment.append(text.slice(at));
      node.replaceWith(fragment);
    }
    if (!marks.length) return;
    const target = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    (marks.find((m) => target && target.contains(m)) || marks[0]).scrollIntoView({ block: "center" });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      marks.forEach((m) => m.replaceWith(document.createTextNode(m.textContent)));
      root.normalize();
    });
  }

  window.marinSearchWords = marinSearchWords;
  window.marinSearchSnippet = marinSearchSnippet;
  window.marinSearchRemember = marinSearchRemember;
  window.marinSearchHighlight = marinSearchHighlight;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", marinSearchHighlight);
  else marinSearchHighlight();

  // ---- Search: <marin-search> ----------------------------------------------------------------------------------------
  // One search for every app: the box, the count, the results and the matching. The rules are "Search" in Marin UI's
  // docs/components.md.
  //   home page      <marin-search for="#cards">                     the best results in place of the cards; Enter opens search.html
  //   results page   <marin-search mode="page">                      every result, in groups, for the search in the address (?q=)
  //   document set   <marin-search mode="set" src="search.json" for="#cards">   every result in the set, in place
  //   left nav       <marin-search mode="nav" src="search.json" for="#groups">  the same, names only
  // A list that shows its first items and a button that adds more: "Show more (10 of 42 left)", then "Show all 52".
  // Search and Updates use it. `draw(item)` returns one item's element; the button moves focus to the first one added
  // (its link, when it has one). Returns the button's paragraph for the caller to place, or null when all items fit.
  function marinShowMore(list, items, { draw, first, batch, named, className }) {
    list.append(...items.slice(0, first).map(draw));
    if (items.length <= first) return null;
    let shown = first;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "action-button";
    const more = document.createElement("p");
    if (className) more.className = className;
    more.append(button);
    const label = () => {
      const left = items.length - shown;
      const words = left <= batch ? `Show all ${items.length.toLocaleString("en-US")}` : `Show more (${batch} of ${left.toLocaleString("en-US")} left)`;
      const hidden = document.createElement("span");
      hidden.className = "visually-hidden";
      hidden.textContent = ` ${named}`;
      button.replaceChildren(words, hidden);
    };
    button.addEventListener("click", () => {
      const added = items.slice(shown, shown + batch).map(draw);
      list.append(...added);
      shown += added.length;
      if (shown >= items.length) more.remove();
      else label();
      const target = added[0]?.querySelector("a") || added[0];
      if (target) {
        if (!target.matches("a, button, [tabindex]")) target.tabIndex = -1;
        target.focus();
      }
    });
    label();
    return more;
  }

  // A home page and a results page read what to search from search-sources.json ("sources" names another file).
  const SEARCH_DRAW_PAUSE = 150;
  const SEARCH_SAY_PAUSE = 800;
  const SEARCH_SHORT = 8; // results under a home page's box
  const SEARCH_FIRST = 10; // results in a group before its button
  const SEARCH_BATCH = 100; // results a button adds
  let searchCount = 0;

  async function searchJson(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return response.json();
  }

  /** The whole address of a result, or "" when it is not a web address. */
  function searchHref(href, base) {
    try {
      const url = new URL(href, base);
      return /^https?:$/.test(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }

  /** An entry of a list, ready to match. `app` is the app it opens. */
  function searchEntry(raw, app, base) {
    const alts = [].concat(raw.a || []);
    let what = raw.w || raw.p || "";
    let text = raw.t || raw.d || "";
    // A one-line description that only says what the entry is ("Program of Parks") is not a line of text.
    if (!what && raw.k && text.startsWith(`${raw.k} of `)) [what, text] = [text, ""];
    if (text === raw.k) text = "";
    const entry = { kind: raw.k || "", name: String(raw.n || ""), code: String(raw.c || ""), status: raw.s || "", what, text, app, href: searchHref(raw.h || "", base) };
    entry.plainName = searchPlain(entry.name).trim();
    entry.plainCode = searchPlain(entry.code);
    entry.plainAlts = alts.map(searchPlain);
    entry.nameWords = marinSearchWords(entry.name);
    entry.altWords = marinSearchWords([...alts, raw.p || ""].join(" "));
    entry.textWords = marinSearchWords(`${raw.k || ""} ${what} ${text}`);
    return entry;
  }

  /** How well an entry fits: 0 unless every typed word starts a word of its name, other names, code or text. */
  function searchScore(entry, words, query) {
    const starts = (list, word) => list.some((one) => one.startsWith(word));
    let total = 0;
    for (const word of words) {
      if (starts(entry.nameWords, word) || (entry.plainCode && entry.plainCode.startsWith(word))) total += 3;
      else if (starts(entry.altWords, word)) total += 2;
      else if (starts(entry.textWords, word)) total += 1;
      else return 0;
    }
    if (entry.plainCode && entry.plainCode === query) total += 100;
    if (entry.plainAlts.some((alt) => alt === query || alt === `marin ${query}` || alt === `marin county ${query}`)) total += 50;
    if (entry.plainName === query) total += 100;
    else if (entry.plainName.startsWith(query)) total += 20;
    else if (entry.plainName.includes(query)) total += 10; // a section number typed alone (24.3)
    return total;
  }

  class MarinSearch extends HTMLElement {
    connectedCallback() {
      if (this.dataset.rendered) return;
      this.dataset.rendered = "true";
      this.render();
    }

    get mode() {
      const mode = this.getAttribute("mode") || "home";
      return ["home", "page", "set", "nav"].includes(mode) ? mode : "home";
    }

    /** What the results replace while there is text in the box. */
    get covered() {
      const selector = this.getAttribute("for");
      if (!selector) return [];
      try {
        return [...document.querySelectorAll(selector)];
      } catch {
        componentWarning(this, `"${selector}" is not a selector.`);
        return [];
      }
    }

    get resultsUrl() {
      return new URL(normalizedAttribute(this, "results", "search.html"), document.baseURI).href;
    }

    node(tag, attributes = {}, ...children) {
      const node = document.createElement(tag);
      Object.entries(attributes).forEach(([key, value]) => {
        if (key === "text") node.textContent = value;
        else if (value !== false && value != null) node.setAttribute(key, value === true ? "" : value);
      });
      node.append(...children);
      return node;
    }

    // ---- what can be found ----
    /** Reads every list once. A list that fails is counted, and read again by Try again. */
    load() {
      this.loading ||= this.read().catch((error) => {
        console.error("[Marin App Shell] Search:", error);
        return { entries: [], kinds: [], failed: 1, worked: 0, byApp: false };
      });
      return this.loading;
    }

    async read() {
      const found = { entries: [], kinds: [], failed: 0, worked: 0, byApp: false };
      if (this.mode === "set" || this.mode === "nav") {
        const src = new URL(normalizedAttribute(this, "src", "search.json"), document.baseURI).href;
        const list = await searchJson(src);
        found.entries = (Array.isArray(list) ? list : list.entries || []).map((raw) => searchEntry(raw, "", src));
        found.worked = 1;
        return found;
      }
      const at = new URL(normalizedAttribute(this, "sources", "search-sources.json"), document.baseURI).href;
      const config = await searchJson(at);
      this.app = config.app;
      this.ownFirst = !config.catalog;
      const lists = config.lists.map((list) => ({ url: new URL(list.src, at).href, app: list.app || config.app, own: !list.app || list.app === config.app }));
      const attempt = async (work) => {
        try {
          const value = await work();
          found.worked += 1;
          return value;
        } catch (error) {
          console.error("[Marin App Shell] Search:", error);
          found.failed += 1;
          return null;
        }
      };
      if (config.catalog) {
        const catalog = await attempt(() => searchJson(new URL(config.catalog, at).href));
        (Array.isArray(catalog) ? catalog : []).forEach((app) => {
          if (app.searchIndex && !app.unlisted) lists.push({ url: new URL(app.searchIndex, at).href, app: app.name, own: false });
        });
      }
      found.byApp = Boolean(config.catalog) || new Set(lists.map((list) => list.app)).size > 1;
      const read = await Promise.all(lists.map(async (list) => {
        const doc = await attempt(() => searchJson(list.url));
        if (!doc) return { entries: [], kinds: [] };
        const base = list.own || !doc.base ? (list.own ? at : list.url) : doc.base;
        // A set's own file has every document and section with its text: it is used in place of the list's entries of that kind.
        const sets = await Promise.all((doc.sets || []).map(async (set) => {
          const src = new URL(set.src, base).href;
          const rows = await attempt(() => searchJson(src));
          return { kind: set.kind, entries: (Array.isArray(rows) ? rows : []).map((raw) => searchEntry({ ...raw, k: set.kind }, list.app, src)) };
        }));
        const filled = new Set(sets.filter((set) => set.entries.length).map((set) => set.kind));
        const rows = (Array.isArray(doc) ? doc : doc.entries || []).filter((raw) => !filled.has(raw.k));
        return { kinds: doc.kinds || [], entries: [...rows.map((raw) => searchEntry(raw, list.app, base)), ...sets.flatMap((set) => set.entries)] };
      }));
      read.forEach((list) => {
        found.kinds.push(...list.kinds);
        found.entries.push(...list.entries);
      });
      found.entries = found.entries.filter((entry) => entry.name && entry.href);
      return found;
    }

    // ---- the box ----
    render() {
      searchCount += 1;
      const id = searchCount === 1 ? "marin-search-input" : `marin-search-input-${searchCount}`;
      this.input = this.node("input", { type: "search", id, name: "q", autocomplete: "off", enterkeyhint: "search" });
      const form = this.node("form", { action: this.resultsUrl, method: "get" }, this.node("div", { class: "search-input-field" }, this.node("label", { for: id, text: "Search" }), this.input));
      // The line above the results is the shell's own <marin-results>, waiting for a pause in typing before it is said.
      this.summary = this.node("marin-results", { hidden: true });
      this.summary.sayPause = SEARCH_SAY_PAUSE;
      this.results = this.node("div", { class: "app-search__results" });
      const parts = [form, this.summary];
      if (this.mode === "page") parts.push(this.node("div", { class: "action-toolbar" }, this.node("marin-actions", { context: "page", actions: "share bookmark print" })));
      const label = normalizedAttribute(this, "label", "Search");
      this.replaceChildren(this.node("search", { class: `app-search app-search--${this.mode}`, "aria-label": label }, ...parts, this.results));
      this.words = [];

      this.input.addEventListener("focus", () => this.load());
      this.input.addEventListener("input", () => {
        window.clearTimeout(this.drawTimer);
        this.drawTimer = window.setTimeout(() => this.run(), this.input.value.trim() ? SEARCH_DRAW_PAUSE : 0);
      });
      form.addEventListener("submit", (event) => this.submit(event));
      this.input.addEventListener("keydown", (event) => {
        if (event.isComposing) return;
        if (event.key === "ArrowDown" && this.links[0]) {
          event.preventDefault();
          this.links[0].focus();
        } else if (event.key === "Escape" && this.input.value) {
          event.preventDefault();
          this.input.value = "";
          this.run();
        }
      });
      this.results.addEventListener("keydown", (event) => {
        const links = this.links;
        const at = links.indexOf(document.activeElement);
        if (event.key === "Escape") this.input.focus();
        else if (at > -1 && event.key === "ArrowDown" && links[at + 1]) {
          event.preventDefault();
          links[at + 1].focus();
        } else if (at > -1 && event.key === "ArrowUp") {
          event.preventDefault();
          (links[at - 1] || this.input).focus();
        }
      });
      this.results.addEventListener("click", (event) => {
        const link = event.target.closest("a[data-search-result]");
        if (link) link.href = marinSearchRemember(link.href, this.words);
      });

      if (this.mode === "page") {
        this.pageTitle = document.title;
        this.settled = true;
        const fromAddress = () => {
          this.input.value = new URLSearchParams(location.search).get("q") || "";
          this.settled = true;
          this.run();
        };
        window.addEventListener("popstate", fromAddress);
        fromAddress();
      } else {
        // Back to a page whose box still holds a search.
        window.addEventListener("pageshow", () => {
          if (this.input.value.trim()) this.run();
        });
      }
    }

    get links() {
      return [...this.results.querySelectorAll("a[href]")].filter((link) => !link.closest("[hidden]"));
    }

    async submit(event) {
      const query = this.input.value.trim();
      if (this.mode === "home" && query) return; // the form opens the results page
      event.preventDefault();
      if (this.mode === "home" || !query) return;
      window.clearTimeout(this.drawTimer);
      await this.run();
      if (this.mode === "page") this.settled = true; // a search that was sent is one that Back returns to
      else this.links[0]?.focus();
    }

    address(query) {
      const url = new URL(location.href);
      if (query === (url.searchParams.get("q") || "")) return url.href; // however it was written
      if (query) url.searchParams.set("q", query);
      else url.searchParams.delete("q");
      return url.href;
    }

    // ---- the results ----
    async run() {
      const typed = this.input.value.trim().replace(/\s+/g, " ");
      const words = marinSearchWords(typed);
      const turn = (this.turn = (this.turn || 0) + 1);
      if (this.mode === "page") {
        if (this.address(typed) !== new URL(location.href).href) {
          // The first change after a search that was sent is a new step back; the typing after it is not.
          if (this.settled && new URLSearchParams(location.search).get("q")) history.pushState(null, "", this.address(typed));
          else history.replaceState(history.state, "", this.address(typed));
          this.settled = false;
        }
        document.title = typed ? `${typed} | ${this.pageTitle}` : this.pageTitle;
      }
      window.clearTimeout(this.sayTimer);
      this.words = words;
      if (!words.length) {
        this.results.replaceChildren();
        window.clearTimeout(this.summary.sayTimer);
        this.summary.hidden = true;
        this.cover(false);
        return;
      }
      const waiting = window.setTimeout(() => {
        if (turn === this.turn) this.say(loadingMessage());
      }, 300);
      const data = await this.load();
      window.clearTimeout(waiting);
      if (turn !== this.turn) return; // the box has changed since
      const query = searchPlain(typed);
      const order = new Map(data.kinds.map((kind, index) => [kind.k, index]));
      const placed = (entry) => order.get(entry.kind) ?? order.size;
      const inSet = this.mode === "set" || this.mode === "nav";
      const found = data.entries
        .map((entry, index) => ({ entry, index, score: searchScore(entry, words, query) }))
        .filter((one) => one.score)
        .sort((a, b) => b.score - a.score || (inSet ? a.index - b.index : placed(a.entry) - placed(b.entry) || a.entry.name.localeCompare(b.entry.name, "en", { sensitivity: "base", numeric: true })));
      if (!data.worked) {
        this.results.replaceChildren(this.retry());
        this.say("Search could not load.");
        this.cover(false);
        return;
      }
      const parts = [];
      if (this.mode === "home") parts.push(...this.short(found, data, typed));
      else if (inSet) {
        if (found.length) parts.push(...this.list(found, data, "results"));
      } else parts.push(...this.grouped(found, data));
      if (!found.length && this.mode === "page") parts.push(this.node("p", {}, this.node("a", { href: new URL("./", this.resultsUrl).href, text: `${this.app} home page` })));
      if (data.failed) parts.unshift(this.retry("Some results could not load."));
      this.results.replaceChildren(...parts);
      this.cover(found.length > 0);
      this.summary.hidden = false;
      this.summary.show(found.length, [{ label: "Search", values: [`\u201c${typed}\u201d`] }]);
    }

    cover(hide) {
      this.covered.forEach((element) => {
        element.hidden = hide;
      });
    }

    /** Words in place of the count on the line above the results (loading, or a load that failed), said after a pause. */
    say(words) {
      this.summary.hidden = false;
      this.summary.message(words);
    }

    retry(message) {
      const button = this.node("button", { type: "button", class: "action-button", text: "Try again" });
      button.addEventListener("click", () => {
        this.loading = null;
        this.input.focus();
        this.run();
      });
      return this.node("p", { class: "app-search__more" }, ...(message ? [`${message} `] : []), button);
    }

    /** A home page's results: the best few, this app's own first (not in MarinOS), each saying which app it opens when there is more than one. */
    short(found, data, typed) {
      if (!found.length) return [];
      const own = ({ entry }) => entry.app === this.app;
      const best = data.byApp && this.ownFirst ? [...found.filter(own), ...found.filter((one) => !own(one))] : found;
      const list = this.node("ul", { class: "app-search__list" }, ...best.slice(0, SEARCH_SHORT).map(({ entry }) => this.item(entry, [data.byApp && entry.app, entry.what || entry.kind])));
      if (found.length <= SEARCH_SHORT) return [list];
      const url = new URL(this.resultsUrl);
      url.searchParams.set("q", typed);
      return [list, this.node("p", { class: "app-search__more" }, this.node("a", { href: url.href, text: `All ${found.length.toLocaleString("en-US")} results` }))];
    }

    /** Every result, under the name of the app it opens, or under its kind when the search covers one app. */
    grouped(found, data) {
      const plural = new Map(data.kinds.map((kind) => [kind.k, kind.plural]));
      const groups = new Map();
      found.forEach((one) => {
        const name = data.byApp ? one.entry.app : plural.get(one.entry.kind) || one.entry.kind || this.app;
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name).push(one);
      });
      const own = (name) => (data.byApp && this.ownFirst && name === this.app ? 1 : 0);
      return [...groups]
        .sort(([aName, a], [bName, b]) => own(bName) - own(aName) || b[0].score - a[0].score || b.length - a.length)
        .map(([name, rows]) => this.node("section", { class: "app-search__group" }, this.node("h2", { text: `${name} (${rows.length.toLocaleString("en-US")})` }), ...this.list(rows, data, `${name} results`)));
    }

    /** A list of results: the first few, and a button that adds the rest. */
    list(rows, data, named) {
      const draw = ({ entry }) => this.item(entry, this.mode === "nav" ? [entry.what] : [entry.what || (data.byApp ? entry.kind : "")]);
      const list = this.node("ul", { class: "app-search__list" });
      const more = marinShowMore(list, rows, { draw, first: SEARCH_FIRST, batch: SEARCH_BATCH, named, className: "app-search__more" });
      return more ? [list, more] : [list];
    }

    /** One result: its name, what it is, and a line of text with the typed words marked. */
    item(entry, what) {
      const li = this.node("li", {}, this.node("a", { href: entry.href, "data-search-result": true, text: entry.name }));
      if (entry.code) li.append(` (${entry.code})`);
      if (Object.hasOwn(MARINOS_STATUS_LABELS, entry.status)) li.append(" ", this.node("span", { class: "app-status", "data-status": entry.status, text: MARINOS_STATUS_LABELS[entry.status] }));
      const line = what.filter(Boolean).join(" · ");
      if (line) li.append(this.node("span", { class: "app-search__what", text: line }));
      if (entry.text && this.mode !== "nav") {
        const start = entry.text.length > 170 ? `${entry.text.slice(0, 169).trimEnd()}…` : entry.text;
        li.append(marinSearchSnippet(entry.text, this.words) || this.node("span", { class: "search-snippet", text: start }));
      }
      return li;
    }
  }

  if (!customElements.get("marin-search")) customElements.define("marin-search", MarinSearch);
  componentDefinitions.push(["marin-search", MarinSearch]);

  // Tabs: every [role="tablist"] gets the ARIA tabs keyboard pattern with no
  // per-page JavaScript — one tab in the Tab order at a time (the selected
  // one, or the first if none is selected), Left/Right (Up/Down when
  // aria-orientation="vertical") move between tabs and wrap, Home/End jump to
  // the first/last, and moving to a tab selects it (focus, then click(), so
  // the app's own click handling runs). The Tab-order sync follows
  // aria-selected, however an app sets it. An app that handles these keys
  // itself just calls preventDefault() on them and this stands down. Tablists
  // added after load get the arrow keys but not the Tab-order sync.
  function enabledTabs(tablist) {
    return Array.from(tablist.querySelectorAll('[role="tab"]')).filter(
      (tab) => !tab.disabled && tab.getAttribute("aria-disabled") !== "true"
    );
  }

  function syncTabStops(tablist) {
    const tabs = enabledTabs(tablist);
    if (!tabs.length) return;
    const stop = tabs.find((tab) => tab.getAttribute("aria-selected") === "true") || tabs[0];
    tabs.forEach((tab) => {
      tab.tabIndex = tab === stop ? 0 : -1;
    });
  }

  document.querySelectorAll('[role="tablist"]').forEach((tablist) => {
    syncTabStops(tablist);
    new MutationObserver(() => syncTabStops(tablist)).observe(tablist, {
      attributes: true,
      attributeFilter: ["aria-selected"],
      childList: true,
      subtree: true,
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const current = event.target instanceof Element ? event.target.closest('[role="tab"]') : null;
    const tablist = current && current.closest('[role="tablist"]');
    if (!tablist) return;
    const tabs = enabledTabs(tablist);
    const index = tabs.indexOf(current);
    if (index === -1) return;
    const vertical = tablist.getAttribute("aria-orientation") === "vertical";
    const forward = vertical ? "ArrowDown" : "ArrowRight";
    const back = vertical ? "ArrowUp" : "ArrowLeft";
    let next;
    if (event.key === forward) next = tabs[(index + 1) % tabs.length];
    else if (event.key === back) next = tabs[(index - 1 + tabs.length) % tabs.length];
    else if (event.key === "Home") next = tabs[0];
    else if (event.key === "End") next = tabs[tabs.length - 1];
    else return;
    event.preventDefault();
    next.focus();
    next.click();
  });

  // Tab sections: elements sharing a data-tab-section="name" show together,
  // hidden unless "name" matches the current hash — everything else in the
  // group stays hidden, so a page reads as one section at a time (Help shows
  // only Help, Updates shows only Updates) instead of stacking under
  // whatever's already showing. An unrecognized or empty hash falls back to
  // the first name encountered in the page, so there's no need for an
  // explicit "Home" tab pointing at the default. Pairs automatically with
  // any #app-nav whose links use matching #name hashes — no per-page
  // JavaScript needed.
  const tabSections = document.querySelectorAll("[data-tab-section]");
  if (tabSections.length) {
    const tabNames = [];
    tabSections.forEach((section) => {
      const name = section.dataset.tabSection;
      if (!tabNames.includes(name)) tabNames.push(name);
    });
    const tabNav = document.querySelector("#app-nav");

    function showTabFromHash() {
      const hash = window.location.hash.slice(1);
      // A hash that names an element inside a tab section opens that section
      // and scrolls to the element (for example #tech-marin-ui).
      const target = hash && !tabNames.includes(hash) ? document.getElementById(hash) : null;
      const owner = target ? target.closest("[data-tab-section]") : null;
      const activeName = tabNames.includes(hash) ? hash : owner ? owner.dataset.tabSection : tabNames[0];
      tabSections.forEach((section) => {
        section.hidden = section.dataset.tabSection !== activeName;
      });
      if (owner && !target.hasAttribute("data-subtab")) target.scrollIntoView();
      if (tabNav) {
        tabNav.querySelectorAll('a[href^="#"]').forEach((link) => {
          if (link.getAttribute("href") === `#${activeName}`) link.setAttribute("aria-current", "page");
          else link.removeAttribute("aria-current");
        });
      }
    }

    showTabFromHash();
    window.addEventListener("hashchange", showTabFromHash);
  }

  // Sub-tabs: a [data-subtabs] group inside a tab section holds a [data-subtabs-nav]
  // of links (#panel-id) and [data-subtab] panels. One panel shows at a time: the one
  // the hash names (or contains an element it names), else the first. The nav marks
  // the current link with aria-current, as #app-nav does. A hash on a panel opens its
  // tab section without scrolling to it, so the page stays at the tabs.
  document.querySelectorAll("[data-subtabs]").forEach((group) => {
    const panels = [...group.querySelectorAll("[data-subtab]")];
    const nav = group.querySelector("[data-subtabs-nav]");
    if (!panels.length) return;
    function showSubtab() {
      const target = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
      const owner = target ? target.closest("[data-subtab]") : null;
      const active = panels.includes(owner) ? owner : panels[0];
      panels.forEach((panel) => {
        panel.hidden = panel !== active;
      });
      if (nav) {
        nav.querySelectorAll('a[href^="#"]').forEach((link) => {
          const to = document.getElementById(link.getAttribute("href").slice(1));
          // A link to the tab section itself (not to a panel) is the first panel's.
          const current = to && panels.includes(to) ? to === active : active === panels[0];
          if (current) link.setAttribute("aria-current", "page");
          else link.removeAttribute("aria-current");
        });
      }
    }
    showSubtab();
    window.addEventListener("hashchange", showSubtab);
  });

  // Updates: any [data-updates-repo="repo"] section loads that repo's merged pull requests the first time it becomes
  // visible, and draws them into its own [data-updates-list]: newest first, 10 at a time, up to 100. They are read from
  // updates/<repo>.json at the data address, which marin-data's daily job saves from GitHub, so no visitor's browser
  // calls GitHub; a new update shows within a day. Each card is the pull request's title, linked to it, the date it
  // merged and its list of updates. Visibility is watched through the section's `hidden` attribute, so it works with any
  // tab routing and needs no page script. The job covers marincountygov's public marin- repositories, so the value is a
  // repo name; "marincountygov/<repo>" also works. [data-app-name] on the section sets the status
  // line ("App Name release notes.") and the kicker on a copied card. The words follow
  // marin-digital-standards/content-design/release-notes.md, which audit-pr-text.py checks on every pull request.
  const UPDATES_FIRST = 10;
  const UPDATES_BATCH = 10;
  const UPDATES_MAX = 100;
  const CONVENTIONAL_COMMIT_PREFIX = /^[a-z]+(\([^)]*\))?!?:\s*/i;
  const CUT_OFF = /(…|\.\.\.)$/;
  // Lines that are never an update: the unfilled template and attribution lines.
  const UPDATE_NOISE = /^(describe the change\.?|co-authored-by:.*|signed-off-by:.*|.*generated with .*)$/i;

  /** Markdown to the plain words a reader sees: links keep their text, and backticks, bold and italics go. */
  function plainMarkdown(text) {
    return text
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/`([^`]*)`/g, "$1")
      .replace(/(\*\*|__)(.+?)\1/g, "$2")
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * The text outside HTML comments, found by position rather than a pattern, so no "<!--" is left behind. An unclosed
   * comment hides the rest, as it does on GitHub. The points are always escaped before they are drawn.
   */
  function withoutComments(text) {
    let kept = "";
    let at = 0;
    for (;;) {
      const open = text.indexOf("<!--", at);
      if (open < 0) return kept + text.slice(at);
      kept += text.slice(at, open);
      const close = text.indexOf("-->", open + 4);
      if (close < 0) return kept;
      at = close + 3;
    }
  }

  /**
   * The title and the points of one pull request. The points are, in this order: the bullets under "## Updates"; the
   * body's own top-level bullets (never the template's checkboxes); the sentences before the first heading.
   */
  function marinUpdatePoints(rawTitle, rawBody) {
    let title = String(rawTitle ?? "").trim();
    let body = withoutComments(String(rawBody ?? "").replace(/\r\n?/g, "\n"));
    // GitHub cuts a long title at 72 characters with "…" and starts the body with "…" and the rest: join them again.
    if (CUT_OFF.test(title) && /^\s*(…|\.\.\.)/.test(body)) {
      const [first, ...rest] = body.trimStart().split("\n");
      title = title.replace(CUT_OFF, "") + first.replace(/^(…|\.\.\.)/, "");
      body = rest.join("\n");
    }
    title = plainMarkdown(title.replace(CONVENTIONAL_COMMIT_PREFIX, ""));
    title = title ? title[0].toUpperCase() + title.slice(1) : "Untitled update";
    const lines = body.split("\n");
    const isHeading = (line) => /^#{1,6}\s/.test(line.trim());
    const bulletsIn = (from, to) => {
      const found = [];
      let open = false;
      for (const line of lines.slice(from, to)) {
        if (/^[-*+]\s+\[[ xX]\]/.test(line) || isHeading(line) || /^\s+[-*+]\s/.test(line)) open = false;
        else if (/^[-*+]\s+/.test(line)) {
          found.push(line.replace(/^[-*+]\s+/, ""));
          open = true;
        } else if (!line.trim()) open = false;
        else if (open) found[found.length - 1] += ` ${line.trim()}`;
      }
      return found;
    };
    const start = lines.findIndex((line) => /^#{1,6}\s*updates\s*#*$/i.test(line.trim()));
    let points;
    if (start >= 0) {
      const next = lines.findIndex((line, index) => index > start && isHeading(line));
      points = bulletsIn(start + 1, next < 0 ? lines.length : next);
    } else {
      points = bulletsIn(0, lines.length);
      if (!points.length) {
        const end = lines.findIndex(isHeading);
        // Split after ./!/? only before a capital letter, "(" or "`", so "e.g." and "1.17.2" stay whole.
        points = lines
          .slice(0, end < 0 ? lines.length : end)
          .map((line) => line.trim())
          .filter((line) => line && !/^[-*+]\s/.test(line) && !UPDATE_NOISE.test(line))
          .join(" ")
          .split(/(?<=[.!?])\s+(?=[A-Z(`])/);
      }
    }
    return { title, points: points.map(plainMarkdown).filter((point) => point && !UPDATE_NOISE.test(point)) };
  }
  window.marinUpdatePoints = marinUpdatePoints;

  document.querySelectorAll("[data-updates-repo]").forEach((section) => {
    const repo = section.dataset.updatesRepo;
    const appName = section.dataset.appName;
    const loadedText = appName ? `${appName} release notes.` : "Latest updates loaded.";
    const status = section.querySelector("[data-updates-status]");
    const list = section.querySelector("[data-updates-list]");
    if (!repo || !list) return;

    const owner = repo.includes("/") ? repo : `marincountygov/${repo}`;
    // The app's address is its catalog entry (its id is the repo name); an app not in the catalog is linked where it is open.
    const repoName = repo.includes("/") ? repo.split("/")[1] : repo;
    const siteUrl = marinosSite(repoName) || (() => {
      try { return new URL(document.body.dataset.appRoot || "./", window.location.href).href; } catch { return window.location.href; }
    })();
    const SPARKLE_EMOJI = "✨";
    const POINT_RIGHT_EMOJI = "\u{1F449}";
    let loaded = false;

    function escapeHtml(value) {
      return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function draw(pull) {
      const { title, points } = marinUpdatePoints(pull.title, pull.body);
      const merged = new Date(pull.mergedAt);
      const date = merged.toLocaleString([], { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
      const kickerDate = merged.toLocaleString([], { year: "numeric", month: "short", day: "numeric" });
      const url = /^https:\/\/github\.com\//.test(pull.url || "") ? pull.url : `https://github.com/${owner}/pulls?q=is%3Amerged`;
      const body = points.length ? `<ul>${points.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}</ul>` : "";
      // A card copied on its own (pasted into a chat or an email) loses the page that says which app it is about, so the
      // copy carries the app's name and the date, and a link back to the app. The title is a link only on the page.
      const kicker = appName ? `${SPARKLE_EMOJI} ${appName} updates — ${kickerDate}` : "";
      const kickerHtml = appName ? `${SPARKLE_EMOJI} <b>${escapeHtml(appName)} updates — <i>${escapeHtml(kickerDate)}</i></b>` : "";
      const visitText = appName ? `${POINT_RIGHT_EMOJI} Visit ${appName}` : "";
      const updateBlock = [title, ...points, visitText && `${visitText}: ${siteUrl}`].filter(Boolean).join("\n");
      const text = [kicker, updateBlock].filter(Boolean).join("\n\n");
      const html =
        (kickerHtml ? `${kickerHtml}<br><br>` : "") +
        `<b>${escapeHtml(title)}</b>` +
        body +
        (visitText ? `${points.length ? "" : "<br>"}${POINT_RIGHT_EMOJI} <b><a href="${escapeHtml(siteUrl)}">Visit ${escapeHtml(appName)}</a></b>` : "");
      const card = document.createElement("article");
      card.className = "app-card";
      card.innerHTML =
        `<h3><a href="${escapeHtml(url)}">${escapeHtml(title)}</a></h3>` +
        `<p class="app-help-text">${escapeHtml(date)}</p>` +
        body;
      const markdown = () => contentFormats(new DOMParser().parseFromString(html, "text/html").body).markdown;
      marinActions(card, { context: "card", item: title, url, formats: { text, html, markdown } });
      return card;
    }

    async function loadUpdates() {
      if (loaded) return;
      if (status) status.textContent = loadingMessage();
      list.replaceChildren();
      section.querySelector("[data-updates-more]")?.remove();
      try {
        // One file, already limited to pull requests merged into the main branch, newest first.
        const response = await fetch(`${DATA_URL}updates/${encodeURIComponent(repoName)}.json`);
        if (!response.ok) throw new Error(`Updates file error: ${response.status}`);
        const data = await response.json();
        const pulls = (Array.isArray(data?.updates) ? data.updates : [])
          .filter((pull) => pull?.mergedAt && !Number.isNaN(Date.parse(pull.mergedAt)))
          .sort((a, b) => Date.parse(b.mergedAt) - Date.parse(a.mergedAt))
          .slice(0, UPDATES_MAX);
        if (!pulls.length) {
          if (status) status.textContent = "No updates yet.";
          return;
        }
        loaded = true;
        if (status) status.textContent = loadedText;
        const more = marinShowMore(list, pulls, {
          draw,
          first: UPDATES_FIRST,
          batch: UPDATES_BATCH,
          named: appName ? `${appName} updates` : "updates",
        });
        if (more) {
          more.dataset.updatesMore = "";
          list.after(more);
        }
      } catch (error) {
        console.error(error);
        if (status) status.textContent = "Could not load updates right now.";
      }
    }

    if (!section.hidden) loadUpdates();

    new MutationObserver(() => {
      if (!section.hidden) loadUpdates();
    }).observe(section, { attributes: true, attributeFilter: ["hidden"] });
  });

  // Records from another app: [data-record-list], [data-key-numbers] and [data-chart]
  // draw another app's published JSON as the same cards, numbers and charts that app
  // shows, so one app's records can appear on another app's page without a copy of that
  // app's code. Each one loads its file the first time it becomes visible (the `hidden`
  // attribute of the nearest [data-tab-section], or of the element itself, watched the
  // same way as Updates), so a page with many tabs fetches only what is opened.
  //
  // Shared attributes
  //   data-src       required. JSON address; may be on another site. {date:-29} becomes the UTC
  //                  date 29 days ago (YYYY-MM-DD) and {date:0} today.
  //   data-records   optional. Dot path to the array of records (default: the file itself).
  //   data-match     optional. Field to compare, with data-value. An array field matches when it
  //                  contains the value. Without it every record is used.
  //   data-app-name  optional. Names the source in the status lines.
  //   data-noun      optional. What the records are called (default "records").
  // Field names may be dot paths ("place.address.locality"). Values are set as text, never
  // as HTML; only http(s) addresses become links or images.
  const recordFiles = new Map();
  const dayMs = 86400000;
  const pickPath = (value, path) => String(path || "").split(".").filter(Boolean).reduce((found, key) => (found == null ? found : found[key]), value);
  const expandDates = (src) => src.replace(/\{date:(-?\d+)\}/g, (_, offset) => new Date(Date.now() + Number(offset) * dayMs).toISOString().slice(0, 10));
  const isWebAddress = (value) => /^https?:\/\//.test(value);

  // A YYYY-MM-DD value is a long date; a full date and time is the short form the
  // console shows on its cards ("Nov 2, 4:12 PM"), in Pacific time.
  const asText = (value) => {
    if (Array.isArray(value)) return value.map(asText).filter(Boolean).join(", ");
    if (value == null) return "";
    const text = String(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      const date = new Date(`${text}T00:00:00Z`);
      if (!Number.isNaN(date.getTime())) return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text)) {
      const date = new Date(text);
      if (!Number.isNaN(date.getTime())) return date.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });
    }
    return text;
  };

  // The day a record falls on, in Pacific time, as YYYY-MM-DD.
  const dayOf = (value) => {
    const text = String(value ?? "");
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
    const date = new Date(text);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  };

  function fetchJson(src) {
    if (!recordFiles.has(src)) {
      recordFiles.set(src, fetch(expandDates(src), { cache: "no-store", credentials: "omit" }).then((response) => {
        if (!response.ok) throw new Error(`${src}: ${response.status}`);
        return response.json();
      }));
      recordFiles.get(src).catch(() => recordFiles.delete(src));
    }
    return recordFiles.get(src);
  }

  async function fetchRecords(el) {
    // data-src may name several files, separated by spaces; their records are joined, and a record
    // found in more than one file (same data-unique field) is kept once. One missing file is skipped.
    const sources = el.dataset.src.split(/\s+/).filter(Boolean);
    const loaded = await Promise.allSettled(sources.map((src) => fetchJson(src)));
    if (loaded.every((one) => one.status === "rejected")) throw loaded[0].reason;
    const lists = loaded.filter((one) => one.status === "fulfilled").map((one) => pickPath(one.value, el.dataset.records));
    if (!lists.every(Array.isArray)) throw new Error(`${el.dataset.src}: no list of records`);
    let records = lists.flat();
    if (el.dataset.unique) {
      const seen = new Set();
      records = records.filter((record) => {
        const key = pickPath(record, el.dataset.unique);
        if (key == null || !seen.has(key)) { seen.add(key); return true; }
        return false;
      });
    }
    if (el.dataset.match) {
      records = records.filter((record) => {
        const found = pickPath(record, el.dataset.match);
        return Array.isArray(found) ? found.includes(el.dataset.value) : found === el.dataset.value;
      });
    }
    if (el.dataset.exclude) {
      // "field=value": drop the records whose field equals the value (or lists it).
      const [field, ...rest] = el.dataset.exclude.split("=");
      const value = rest.join("=");
      records = records.filter((record) => {
        const found = pickPath(record, field);
        return !(Array.isArray(found) ? found.includes(value) : found === value);
      });
    }
    return records;
  }

  // Runs `load` once, the first time the element's tab section is shown.
  function whenShown(el, load) {
    const gates = [el.closest("[data-tab-section]"), el.closest("[data-subtab]")].filter(Boolean);
    if (!gates.length) gates.push(el);
    let started = false;
    const start = () => {
      if (started || gates.some((gate) => gate.hidden)) return;
      started = true;
      load();
    };
    start();
    if (!started) gates.forEach((gate) => new MutationObserver(start).observe(gate, { attributes: true, attributeFilter: ["hidden"] }));
  }

  const statusLine = (name) => {
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    status.className = "app-help-text";
    status.dataset[name] = "";
    return status;
  };

  // Record lists: the app's result cards.
  //   data-title     required. Field shown as each card's heading.
  //   data-link      optional. Field holding an http(s) address; the heading links to it.
  //   data-link-template optional. Instead of data-link: an address with {field} parts filled from the record.
  //   data-meta      optional. Comma-separated fields shown under the heading, joined by " — ".
  //                  "field:words" adds words after the value ("redirects:visits" reads "5 visits").
  //   data-hidden-path  optional. Dot path to a flag; when true nothing is drawn and
  //                  data-hidden-text is shown (a service that hides small counts).
  //   data-text      optional. Field shown as a short description under the byline.
  //   data-card-status optional. Field shown as the card's status.
  //   data-sort      optional. Field to sort by; data-sort-order is "desc" (default) or "asc".
  //   data-limit     optional. Most cards drawn (default 24).
  //   data-empty-text optional. Shown instead of "No {noun} found." when no record is left to draw.
  //   data-src       may name several files separated by spaces; data-unique is the field that makes a record the same
  //                  record when it is in more than one of them (an agency and its divisions).
  //   data-columns   optional. 2 or 3: cards in that many columns on a wide screen (one on a narrow one).
  //   data-group    optional. Field to group by (an array field counts each value). The list then draws one card for each
  //                  value, not one for each record: the value as the heading, how many records it has, and the dates
  //                  they span. data-group-link is the address the heading links to, with {value} replaced by the value
  //                  (a campaign's page of records, filtered); data-group-date is the date field for the span.
  //   data-timeframe optional. Field holding each record's date; the status line then says how far back the
  //                  records go: "(last week)", "(last month)", "(last 3 months)" or "(since Jan 5, 2026)".
  document.querySelectorAll("[data-record-list]").forEach((list) => {
    if (!list.dataset.src || !list.dataset.title) return;
    const appName = list.dataset.appName || "records";
    const noun = list.dataset.noun || "records";
    const limit = Number.parseInt(list.dataset.limit || "24", 10) || 24;
    const status = statusLine("recordListStatus");
    const cards = document.createElement("ul");
    cards.className = "search-results-list";
    if (["2", "3"].includes(list.dataset.columns)) cards.classList.add(`search-results-list--${list.dataset.columns}`);
    cards.setAttribute("aria-label", noun);
    list.replaceChildren(status, cards);

    const field = (record, name) => asText(pickPath(record, name));

    // marinCard draws every card; here each record is turned into what it takes. A value that is not set is left out.
    function draw(records) {
      cards.innerHTML = window.marinCards(records.slice(0, limit).map((record, index) => {
        // data-link names a field holding the address; data-link-template builds it from fields: "https://x.org/?id={id}".
        const address = list.dataset.linkTemplate
          ? list.dataset.linkTemplate.replace(/\{([^}]+)\}/g, (_, name) => encodeURIComponent(pickPath(record, name) ?? ""))
          : list.dataset.link ? field(record, list.dataset.link) : "";
        // "field:words" adds the words after the value ("redirects:visits" reads "5 visits").
        const detail = (list.dataset.meta || "").split(",").map((entry) => {
          const [name, words] = entry.trim().split(":");
          const value = field(record, name);
          return value && words ? `${value} ${words}` : value;
        }).filter(Boolean).join(" — ");
        const status = list.dataset.cardStatus ? field(record, list.dataset.cardStatus) : "";
        return {
          id: (list.dataset.unique && field(record, list.dataset.unique)) || address || String(index), name: field(record, list.dataset.title), href: isWebAddress(address) ? address : "", detail,
          text: list.dataset.text ? field(record, list.dataset.text) : "",
          status: status ? { label: status.charAt(0).toUpperCase() + status.slice(1) } : null,
        };
      }));
    }

    whenShown(list, async () => {
      status.textContent = `Loading ${appName}…`;
      try {
        if (list.dataset.hiddenPath && pickPath(await fetchJson(list.dataset.src.split(/\s+/)[0]), list.dataset.hiddenPath) === true) {
          status.textContent = list.dataset.hiddenText || "Too few to show.";
          return;
        }
        let records = await fetchRecords(list);
        if (list.dataset.sort) {
          const direction = list.dataset.sortOrder === "asc" ? 1 : -1;
          records = [...records].sort((a, b) => direction * String(pickPath(a, list.dataset.sort) ?? "").localeCompare(String(pickPath(b, list.dataset.sort) ?? ""), "en", { numeric: true }));
        }
        if (!records.length) {
          status.textContent = list.dataset.emptyText || `No ${noun} found.`;
          return;
        }
        if (list.dataset.group) {
          // One card for each value of the field: its name, how many records it has, and the dates they span.
          const groups = new Map();
          records.forEach((record) => {
            const found = pickPath(record, list.dataset.group);
            (Array.isArray(found) ? found : [found]).filter((value) => value != null && value !== "").forEach((value) => {
              if (!groups.has(String(value))) groups.set(String(value), []);
              groups.get(String(value)).push(record);
            });
          });
          const span = (members) => {
            const days = members.map((record) => dayOf(pickPath(record, list.dataset.groupDate))).filter(Boolean).sort();
            if (!days.length) return { last: "", text: "" };
            const part = (day, withYear) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" });
            const [first, last] = [days[0], days[days.length - 1]];
            const text = first === last ? part(first, true) : first.slice(0, 4) === last.slice(0, 4) ? `${part(first, false)} – ${part(last, true)}` : `${part(first, true)} – ${part(last, true)}`;
            return { last, text };
          };
          const entries = [...groups].map(([value, members]) => ({ value, members, ...span(members) }))
            .sort((a, b) => (b.last || "").localeCompare(a.last || "") || a.value.localeCompare(b.value, "en"));
          cards.innerHTML = window.marinCards(entries.slice(0, limit).map((entry) => {
            const address = (list.dataset.groupLink || "").replace("{value}", encodeURIComponent(entry.value));
            const unit = list.dataset.groupNoun || "records";
            return {
              id: entry.value, name: entry.value, href: isWebAddress(address) ? address : "",
              detail: [`${entry.members.length} ${entry.members.length === 1 ? unit.replace(/s$/, "") : unit}`, entry.text].filter(Boolean).join(" — "),
            };
          }));
          // A count of everything drawn says nothing a person cannot see; only a cut-off list says how much is left out.
          status.textContent = entries.length > limit ? `Showing ${limit} of ${entries.length} ${noun}.` : "";
          return;
        }
        draw(records);
        // How far back the records go, from the oldest one, in Pacific days.
        let span = "";
        if (list.dataset.timeframe) {
          const days = records.map((record) => dayOf(pickPath(record, list.dataset.timeframe))).filter(Boolean).sort();
          if (days.length) {
            const today = dayOf(new Date().toISOString());
            const ago = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${days[0]}T00:00:00Z`)) / dayMs);
            span = ago <= 7 ? "last week" : ago <= 31 ? "last month" : ago <= 93 ? "last 3 months" : `since ${asText(days[0])}`.replace(/(\w+) (\d+), (\d+)/, (_, m, d, y) => `${m.slice(0, 3)} ${d}, ${y}`);
          }
        }
        // A plain count of everything drawn is left out; a cut-off list, or one with a timeframe, says so.
        const counted = records.length > limit ? `Showing ${limit} of ${records.length} ${noun}` : `${records.length} ${noun}`;
        status.textContent = records.length > limit || span ? `${counted}${span ? ` (${span})` : ""}.` : "";
      } catch (error) {
        console.error(error);
        status.textContent = `${appName} could not be loaded right now.`;
      }
    });
  });

  // Key numbers: the app's stat cards. Either numbers a service already added up, or
  // numbers counted from the records.
  //   data-fields       "field:Label,field:Label"; each field is a dot path under data-path
  //                     (default "data") of the service's answer.
  //   data-compute      instead of data-fields, a JSON list counted from the records:
  //                     ["count","Label"], ["count","Label","field","value"] (records where the
  //                     field equals the value), or ["unique","Label","field"] (different values).
  //   data-hidden-path  optional. Dot path to a flag; when true the numbers are withheld and
  //                     data-hidden-text is shown instead (a service that hides small counts).
  document.querySelectorAll("[data-key-numbers]").forEach((box) => {
    if (!box.dataset.src) return;
    const fields = (box.dataset.fields || "")
      .split(",")
      .map((pair) => pair.split(":"))
      .filter(([field, label]) => field && label)
      .map(([field, label]) => [field.trim(), label.trim()]);
    let compute = [];
    try {
      compute = box.dataset.compute ? JSON.parse(box.dataset.compute) : [];
    } catch (error) {
      console.error(error);
    }
    if (!fields.length && !compute.length) return;
    const appName = box.dataset.appName || "numbers";
    const status = statusLine("keyNumbersStatus");
    const grid = document.createElement("div");
    grid.className = "mm-stats-kpis";
    box.replaceChildren(status, grid);

    const add = (label, value) => {
      const card = document.createElement("div");
      card.className = "mm-stats-kpi";
      const name = document.createElement("p");
      name.className = "app-help-text";
      name.textContent = label;
      const number = document.createElement("p");
      number.className = "mm-stats-kpi__value";
      number.textContent = value.toLocaleString("en-US");
      card.append(name, number);
      grid.append(card);
    };

    whenShown(box, async () => {
      status.textContent = `Loading ${appName}…`;
      try {
        if (compute.length) {
          const records = await fetchRecords(box);
          compute.forEach(([kind, label, field, value]) => {
            if (kind === "unique") add(label, new Set(records.map((record) => pickPath(record, field)).filter((v) => v != null && v !== "")).size);
            else add(label, field ? records.filter((record) => pickPath(record, field) === value).length : records.length);
          });
          status.textContent = "";
          return;
        }
        const body = await fetchJson(box.dataset.src);
        if (box.dataset.hiddenPath && pickPath(body, box.dataset.hiddenPath) === true) {
          status.textContent = box.dataset.hiddenText || "Too few to show.";
          return;
        }
        const data = pickPath(body, box.dataset.path || "data");
        if (!data || typeof data !== "object") throw new Error(`${box.dataset.src}: no numbers`);
        fields.forEach(([field, label]) => {
          const value = pickPath(data, field);
          if (typeof value === "number") add(label, value);
        });
        status.textContent = grid.children.length ? "" : `No ${appName} numbers found.`;
      } catch (error) {
        console.error(error);
        status.textContent = `${appName} could not be loaded right now.`;
      }
    });
  });

  // Charts: the app's chart cards, drawn by marincharts.js, which ships beside this file and loads when the first chart is
  // shown. No chart library is loaded: an app never names one (audit-charts.py fails if one comes back).
  //   data-chart-title  required. The card's heading.
  //   data-kind         "line" (default; counts per day, or per month) or "bar" (ranked, horizontal).
  //   data-date         line. Field holding each record's date; data-bucket is "day" (default) or "month".
  //   data-group        bar. Field to rank; an array field counts each of its values.
  //   data-sum          optional. Field to add up instead of counting records (rows a service
  //                     already added up by day).
  //   data-top          bar. Most bars drawn (default 10).
  //   data-hidden-path  optional. As for key numbers.
  // Amounts the page already holds (a budget): data-inline names a <script type="application/json"> in the
  // page, { labels: [...], series: [{ name, values: [...] }], format: "currency" | "number" },
  // instead of data-src. Then data-kind is "columns" (vertical) or "bars" (horizontal), and nothing is fetched except
  // marincharts.js. Pie charts ("pie") and stacked series (data-stacked) are not drawn yet.
  //   data-axis         optional. The first column's name in the chart's table, CSV and JSON.
  //   data-unit         optional. What the values are in ("Mentions per day"), shown on the value axis.
  //   data-table        "none" leaves out the chart's "Data table", for a page that shows the same table beside it.
  let chartsLoad = null;
  const loadCharts = () => {
    if (window.marinCharts) return Promise.resolve();
    if (!chartsLoad) {
      chartsLoad = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = `${SHELL_BASE}marincharts.js?v=${SHELL_VERSION}`;
        script.onload = resolve;
        script.onerror = () => {
          chartsLoad = null;
          reject(new Error("marincharts.js could not be loaded"));
        };
        document.head.append(script);
      });
    }
    return chartsLoad;
  };
  // An app's own chart: `await marinChart(element, spec)` draws it, and calling it again redraws it. The first call loads
  // marincharts.js, which then puts its own marinChart here.
  if (!window.marinChart) {
    window.marinChart = async (element, spec) => {
      await loadCharts();
      return window.marinChart(element, spec);
    };
  }
  document.querySelectorAll("[data-chart]").forEach((box) => {
    if ((!box.dataset.src && !box.dataset.inline) || !box.dataset.chartTitle) return;
    // audit-charts: allow (the shell tells an app still naming a library to remove it)
    if (box.dataset.chartLib) componentWarning(box, "data-chart-lib is no longer used: marincharts.js draws every chart. Remove the attribute and the app's copy of the library.");
    const appName = box.dataset.appName || "chart";
    const inlineKind = ["columns", "bars", "pie"].includes(box.dataset.kind) ? box.dataset.kind : "";
    const kind = box.dataset.kind === "bar" ? "bar" : "line";
    const card = document.createElement("section");
    card.className = "app-card";
    const heading = document.createElement("h3");
    heading.textContent = box.dataset.chartTitle;
    const status = statusLine("chartStatus");
    const plotBox = document.createElement("div");
    card.append(heading, status, plotBox);
    box.replaceChildren(card);
    // The chart's own buttons (<marin-actions context="chart"> beside the box in its .chart-block) go in the card,
    // under its heading, as on a card the app draws itself.
    const block = box.parentElement;
    const buttons = block?.querySelector(":scope > marin-actions[context=chart]");
    if (buttons && block.querySelectorAll("[data-chart]").length === 1) heading.after(buttons);
    // marincharts.js draws the chart; it says itself when there is nothing to draw.
    async function drawNative(spec) {
      await loadCharts();
      const chart = window.marinChart(plotBox, { title: box.dataset.chartTitle, axis: box.dataset.axis, unit: box.dataset.unit, table: box.dataset.table !== "none", emptyText: box.dataset.emptyText, ...spec });
      status.hidden = Boolean(chart.data);
      status.textContent = chart.data ? "" : box.dataset.emptyText || "Nothing to show yet.";
      plotBox.hidden = !chart.data;
    }

    const monthOf = (day) => day.slice(0, 7);
    function tally(records) {
      const sum = (record) => (box.dataset.sum ? Number(pickPath(record, box.dataset.sum)) || 0 : 1);
      const counts = new Map();
      if (kind === "bar") {
        records.forEach((record) => {
          const found = pickPath(record, box.dataset.group);
          (Array.isArray(found) ? found : [found]).filter((v) => v != null && v !== "").forEach((v) => counts.set(String(v), (counts.get(String(v)) || 0) + sum(record)));
        });
        return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, Number.parseInt(box.dataset.top || "10", 10) || 10);
      }
      const byMonth = box.dataset.bucket === "month";
      records.forEach((record) => {
        const day = dayOf(pickPath(record, box.dataset.date));
        if (!day) return;
        const key = byMonth ? monthOf(day) : day;
        counts.set(key, (counts.get(key) || 0) + sum(record));
      });
      const keys = [...counts.keys()].sort();
      if (!keys.length) return [];
      // Keep the quiet days and months on the line, so a gap looks like a gap.
      const filled = [];
      const step = (key) => {
        const [year, month, day] = key.split("-").map(Number);
        const next = byMonth ? new Date(Date.UTC(year, month, 1)) : new Date(Date.UTC(year, month - 1, day + 1));
        return next.toISOString().slice(0, byMonth ? 7 : 10);
      };
      for (let key = keys[0], guard = 0; key <= keys[keys.length - 1] && guard < 800; key = step(key), guard += 1) filled.push([key, counts.get(key) || 0]);
      return filled;
    }

    const labelFor = (key) => {
      if (kind === "bar") return key;
      const date = new Date(`${key.length === 7 ? `${key}-01` : key}T00:00:00Z`);
      return date.toLocaleDateString("en-US", key.length === 7 ? { month: "short", year: "numeric", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" });
    };

    async function drawInline() {
      const holder = document.getElementById(box.dataset.inline);
      const spec = holder ? JSON.parse(holder.textContent) : null;
      if (inlineKind === "pie" || box.hasAttribute("data-stacked")) {
        componentWarning(box, "marincharts.js does not draw pie or stacked charts yet.");
        status.textContent = box.dataset.emptyText || "Nothing to show yet.";
        return;
      }
      await drawNative({ kind: inlineKind, labels: spec?.labels, series: spec?.series, format: spec?.format, unit: spec?.unit || box.dataset.unit });
    }

    whenShown(box, async () => {
      status.textContent = `Loading ${appName}…`;
      try {
        if (inlineKind) {
          await drawInline();
          return;
        }
        const [body] = await Promise.all([fetchJson(box.dataset.src.split(/\s+/)[0]), loadCharts()]);
        if (box.dataset.hiddenPath && pickPath(body, box.dataset.hiddenPath) === true) {
          // The key numbers beside it already say why; a second card saying it again adds nothing.
          box.hidden = true;
          return;
        }
        const records = await fetchRecords(box);
        const entries = tally(records);
        if (!entries.length) {
          if ("hideEmpty" in box.dataset) {
            box.hidden = true;
            return;
          }
          status.textContent = box.dataset.emptyText || "Nothing to show yet.";
          return;
        }
        const labels = entries.map(([key]) => labelFor(key));
        const values = entries.map(([, count]) => count);
        await drawNative({
          kind: kind === "bar" ? "bars" : "line",
          axis: box.dataset.axis || (kind === "bar" ? "Name" : "Date"),
          labels,
          series: [{ name: box.dataset.seriesName || box.dataset.appName || "Count", values }],
        });
      } catch (error) {
        console.error(error);
        status.textContent = `${appName} could not be loaded right now.`;
      }
    });
  });

  // Security: any [data-security-json="path"] section lazy-loads that path
  // (same-origin, same repo — unlike Updates, there's no cross-repo GitHub
  // API call needed) the first time it becomes visible, and renders its
  // security.json's publicSecurity block only — never the full document,
  // per marin-digital-standards/security/standard.md's public/internal
  // separation. An app with no security.json yet (fetch 404s) gets a plain
  // "not yet published" status instead of an error, since that's the
  // honest, expected state for most apps today.
  document.querySelectorAll("[data-security-json]").forEach((section) => {
    const jsonPath = section.dataset.securityJson;
    const status = section.querySelector("[data-security-status]");
    const content = section.querySelector("[data-security-content]");
    if (!jsonPath || !status || !content) return;

    let loaded = false;

    function escapeHtml(value) {
      return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    // Who the app is for comes from project.audience in the app's own
    // marin.yml, so it can't drift from the manifest. The security profile
    // label is only the fallback when marin.yml can't be read.
    const AUDIENCE_LABELS = {
      staff: "County staff",
      public: "The public",
      developers: "Developers",
    };
    const PROFILE_LABELS = {
      "public-web": "Public web application",
      "public-api": "Public API",
      authenticated: "Authenticated application",
      internal: "For County staff",
      custom: "Custom",
    };

    async function loadSecurity() {
      if (loaded) return;
      status.textContent = loadingMessage();
      try {
        const response = await fetch(jsonPath, { cache: "no-store" });
        if (response.status === 404) {
          loaded = true;
          status.textContent = "No security information has been published for this application yet.";
          return;
        }
        if (!response.ok) throw new Error(`security.json fetch failed: ${response.status}`);
        const config = await response.json();
        const pub = config?.publicSecurity;
        loaded = true;
        if (!pub) {
          status.textContent = "This application's security.json has no public security summary yet.";
          return;
        }
        const manifest = await fetch(appManifestUrl(), { cache: "no-store" })
          .then((res) => (res.ok ? res.text() : ""))
          .catch(() => "");
        const audienceLabel = AUDIENCE_LABELS[manifestProjectScalar(manifest, "audience")];
        const profileLabel = audienceLabel || PROFILE_LABELS[config.profile] || "Not set";
        status.textContent = pub.lastReviewed ? `Last reviewed ${escapeHtml(pub.lastReviewed)}.` : "Review date not recorded.";
        const controlsHtml =
          Array.isArray(pub.controls) && pub.controls.length
            ? `<ul>${pub.controls.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
            : "<p>No controls listed yet.</p>";
        const dataEntries = pub.data && typeof pub.data === "object" ? Object.entries(pub.data) : [];
        const dataHtml = dataEntries.length
          ? `<ul>${dataEntries
              .map(([key, value]) => `<li>${escapeHtml(key)}: ${escapeHtml(String(value))}</li>`)
              .join("")}</ul>`
          : "";
        content.innerHTML =
          `<p><b>${audienceLabel ? "Built for" : "Security profile"}:</b> ${escapeHtml(profileLabel)}</p>` +
          `<h4>Security controls</h4>${controlsHtml}` +
          (dataHtml ? `<h4>Data</h4>${dataHtml}` : "");
      } catch (error) {
        loaded = true;
        console.error(error);
        status.textContent = "Couldn't load security information right now.";
      }
    }

    if (!section.hidden) loadSecurity();

    new MutationObserver(() => {
      if (!section.hidden) loadSecurity();
    }).observe(section, { attributes: true, attributeFilter: ["hidden"] });
  });

  // Builds an accessibility score gauge (see .app-score in app-brand.css) for
  // an integer 0-100 Lighthouse score: a ring, the number, and the band word.
  // Bands match Lighthouse's own. Exposed as window.marinScoreGauge so other
  // scripts (marin-os's score table) draw the identical component.
  function marinScoreGauge(score, { large = false } = {}) {
    const value = Math.max(0, Math.min(100, Math.round(Number(score))));
    const band = value >= 90 ? "good" : value >= 50 ? "needs-improvement" : "poor";
    const label = { good: "Good", "needs-improvement": "Needs improvement", poor: "Poor" }[band];
    const SVG = "http://www.w3.org/2000/svg";
    const svgEl = (name, attrs) => {
      const el = document.createElementNS(SVG, name);
      Object.entries(attrs).forEach(([key, val]) => el.setAttribute(key, val));
      return el;
    };

    const wrapper = document.createElement("span");
    wrapper.className = `app-score${large ? " app-score--large" : ""}`;
    wrapper.dataset.band = band;

    // r = 100 / (2 * PI), so the circumference is exactly 100 and the arc's
    // dash length is simply the score.
    const ring = svgEl("svg", { class: "app-score__ring", viewBox: "0 0 36 36", "aria-hidden": "true", focusable: "false" });
    ring.append(
      svgEl("circle", { class: "app-score__track", cx: 18, cy: 18, r: 15.9155 }),
      svgEl("circle", {
        class: "app-score__arc",
        cx: 18,
        cy: 18,
        r: 15.9155,
        transform: "rotate(-90 18 18)",
        "stroke-dasharray": `${value} 100`,
      })
    );
    const number = svgEl("text", { class: "app-score__number", x: 18, y: 18 });
    number.textContent = String(value);
    ring.append(number);

    const text = document.createElement("span");
    text.className = "app-score__label";
    const hidden = document.createElement("span");
    hidden.className = "visually-hidden";
    hidden.textContent = `Accessibility score ${value} out of 100: `;
    text.append(hidden, document.createTextNode(label));

    wrapper.append(ring, text);
    return wrapper;
  }
  window.marinScoreGauge = marinScoreGauge;

  // Accessibility: any [data-accessibility-scores] section lazy-loads the
  // shared MarinOS Lighthouse results the first time it becomes visible and
  // shows this app's own entry. Automated testing only — never labelled as
  // WCAG conformance. A failed scan is not shown as a low score: the last good
  // result stays visible with its date, or "not available" if there is none.
  document.querySelectorAll("[data-accessibility-scores]").forEach((section) => {
    const status = section.querySelector("[data-accessibility-status]");
    const content = section.querySelector("[data-accessibility-content]");
    if (!status || !content) return;

    const STALE_AFTER_DAYS = 14;
    const scoresUrl = LIGHTHOUSE_URL;
    let loaded = false;

    function formatDate(iso) {
      const date = new Date(iso);
      return Number.isNaN(date.getTime())
        ? ""
        : date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    }

    async function resolveAppId() {
      const header = document.querySelector("marin-app-header");
      const direct =
        section.dataset.accessibilityAppId ||
        (header ? normalizedAttribute(header, "app-id") : "") ||
        document.body.dataset.appId ||
        "";
      if (direct) return direct;
      const response = await fetch(CATALOG_URL);
      if (!response.ok) throw new Error(`catalog fetch failed: ${response.status}`);
      const current = window.location.href;
      const match = (await response.json()).find((entry) => {
        const href = safeLinkUrl(entry?.url);
        return href && current.startsWith(href);
      });
      return match ? match.id : "";
    }

    function show(entry) {
      const good =
        entry && entry.status === "success"
          ? { score: entry.score, testedAt: entry.testedAt }
          : (entry && entry.lastSuccess) || null;
      content.replaceChildren();
      if (!good) {
        status.textContent = "An accessibility score isn't available for this application yet.";
        return;
      }
      const scoreLine = document.createElement("p");
      scoreLine.append(marinScoreGauge(good.score, { large: true }));
      const source = document.createElement("p");
      source.className = "app-help-text";
      const notes = [];
      if (entry.status !== "success") notes.push("The latest scan didn't finish, so this is the last successful result.");
      else if (Date.now() - new Date(good.testedAt).getTime() > STALE_AFTER_DAYS * 86400000) notes.push("This result is out of date.");
      source.textContent = ["Google Lighthouse", `Tested ${formatDate(good.testedAt)}`, ...notes].join(". ") + (notes.length ? "" : ".");
      content.append(scoreLine, source);
      // The same test, run live: PageSpeed Insights' own results page for the
      // tested address (mobile, matching how the stored score was produced).
      const tested = entry.url;
      if (tested) {
        const report = document.createElement("p");
        const link = document.createElement("a");
        link.href = `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(tested)}&form_factor=mobile`;
        link.textContent = "Lighthouse results";
        report.append(link);
        content.append(report);
      }
      status.textContent = "";
    }

    async function loadScore() {
      if (loaded) return;
      status.textContent = loadingMessage();
      try {
        const [appId, response] = await Promise.all([resolveAppId(), fetch(scoresUrl, { cache: "no-store" })]);
        loaded = true;
        if (response.status === 404) {
          status.textContent = "Accessibility scores haven't been collected yet.";
          return;
        }
        if (!response.ok) throw new Error(`scores fetch failed: ${response.status}`);
        const data = await response.json();
        show(appId && data && data.apps ? data.apps[appId] : null);
      } catch (error) {
        loaded = true;
        console.error(error);
        status.textContent = "Couldn't load the accessibility score right now.";
      }
    }

    if (!section.hidden) loadScore();

    new MutationObserver(() => {
      if (!section.hidden) loadScore();
    }).observe(section, { attributes: true, attributeFilter: ["hidden"] });
  });

  // Tech: any [data-tech-data] section lazy-loads the shared MarinOS tech data
  // the first time it becomes visible and shows this app's own entry. Missing
  // data is never shown as zero, "No", or "none": each part says "Not
  // available", "Not documented" or "Unable to retrieve" instead.
  document.querySelectorAll("[data-tech-data]").forEach((section) => {
    const status = section.querySelector("[data-tech-status]");
    const content = section.querySelector("[data-tech-content]");
    if (!status || !content) return;

    const base = DATA_URL;
    const ECOSYSTEMS = { npm: "npm", githubactions: "GitHub Actions", pypi: "PyPI", github: "GitHub" };
    // MarinOS nests several apps' Tech details on one page, so the block's
    // headings start at data-tech-heading-level (default 3) instead of fixed h3.
    const level = Math.min(5, Math.max(2, Number(section.dataset.techHeadingLevel) || 3));
    const heading = (text, extra = 0) => el(`h${level + extra}`, text);
    // SPDX id -> readable name ("MIT" -> "MIT License"), as reported by GitHub
    // when the data was collected; unknown ids are shown as they are.
    let licenseNames = {};
    const licenseLabel = (id) => licenseNames[id] || id;
    // Marin App Shell and Marin UI have their own Tech details on MarinOS.
    let componentLinks = {};
    let loaded = false;

    const formatDate = (iso) => {
      const date = new Date(iso);
      return Number.isNaN(date.getTime())
        ? ""
        : date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    };
    const el = (name, text, className) => {
      const node = document.createElement(name);
      if (text !== undefined) node.textContent = text;
      if (className) node.className = className;
      return node;
    };
    const labelled = (label, value) => {
      const p = document.createElement("p");
      p.append(el("strong", `${label}: `), value instanceof Node ? value : document.createTextNode(value));
      return p;
    };
    const note = (text) => el("p", text, "app-help-text");
    const table = (caption, headers, rows) => {
      const wrap = el("div", undefined, "app-table-wrap");
      const t = document.createElement("table");
      t.append(el("caption", caption, "visually-hidden"));
      const head = document.createElement("tr");
      headers.forEach((h) => head.append(Object.assign(el("th", h), { scope: "col" })));
      const thead = document.createElement("thead");
      thead.append(head);
      const tbody = document.createElement("tbody");
      rows.forEach((row) => {
        const tr = document.createElement("tr");
        row.forEach((cell) => {
          const td = document.createElement("td");
          if (cell instanceof Node) td.append(cell);
          else td.textContent = cell;
          tr.append(td);
        });
        tbody.append(tr);
      });
      t.append(thead, tbody);
      wrap.append(t);
      return wrap;
    };

    // Mirrors marin-data's scripts/marinos/tech.js: the root package is the repository itself, and
    // direct dependencies are the ones the root depends on.
    function dependencyRows(doc) {
      const relationships = doc.relationships || [];
      const roots = new Set(relationships.filter((r) => r.relationshipType === "DESCRIBES").map((r) => r.relatedSpdxElement));
      const direct = new Set(
        relationships.filter((r) => r.relationshipType === "DEPENDS_ON" && roots.has(r.spdxElementId)).map((r) => r.relatedSpdxElement)
      );
      return (doc.packages || [])
        .filter((pkg) => !roots.has(pkg.SPDXID))
        .map((pkg) => {
          const purl = (pkg.externalRefs || []).find((ref) => ref.referenceType === "purl");
          const eco = purl && /^pkg:([^/]+)\//.exec(purl.referenceLocator);
          const license = pkg.licenseConcluded || pkg.licenseDeclared;
          return [
            pkg.name,
            pkg.versionInfo || "Not provided",
            direct.has(pkg.SPDXID) ? "Direct" : "Transitive",
            eco ? ECOSYSTEMS[eco[1]] || eco[1] : "Not provided",
            license && license !== "NOASSERTION" && license !== "NONE" ? licenseLabel(license) : "Not provided",
          ];
        })
        .sort((a, b) => (a[2] === b[2] ? a[0].localeCompare(b[0]) : a[2] === "Direct" ? -1 : 1));
    }

    function renderLanguages(entry) {
      const frag = document.createDocumentFragment();
      frag.append(heading("Languages"));
      const langs = entry.languages;
      const data = langs && (langs.status === "success" ? langs : langs.lastSuccess);
      if (data && data.percentages) {
        frag.append(
          table("Languages used in the repository", ["Language", "Usage"], Object.entries(data.percentages).map(([name, pct]) => [name, `${pct.toFixed(1)}%`]))
        );
        frag.append(note(`Calculated from the code in the repository, as reported by GitHub${langs.status === "success" ? "" : ". The latest update failed, so this is the last successful result"}.`));
      } else if (langs && langs.status === "none-detected") {
        frag.append(el("p", "GitHub detected no programming languages in this repository."));
      } else {
        frag.append(el("p", "Unable to retrieve language information."));
      }
      if (entry.repository) {
        const link = el("a", entry.repository);
        link.href = entry.url || `https://github.com/${entry.repository}`;
        frag.append(labelled("Repository", link));
      }
      if (data && data.primary) frag.append(labelled("Primary language", data.primary));
      if (entry.license) frag.append(labelled("License", licenseLabel(entry.license)));
      if (entry.pushedAt && formatDate(entry.pushedAt)) frag.append(labelled("Last updated", formatDate(entry.pushedAt)));
      return frag;
    }

    async function renderDependencies(entry) {
      const frag = document.createDocumentFragment();
      frag.append(heading("Dependencies"));
      const deps = entry.dependencies;
      if (!deps || deps.status !== "success") {
        frag.append(el("p", deps ? "Unable to retrieve dependency information." : "Not available"));
      } else {
        const total = document.createElement("p");
        total.append(el("strong", `${deps.total} ${deps.total === 1 ? "dependency" : "dependencies"}`));
        frag.append(total);
        if (deps.total === 0) {
          frag.append(el("p", "GitHub's dependency graph found no software dependencies for this application."));
        } else {
          frag.append(el("p", `${deps.direct} direct · ${deps.transitive} transitive`));
        }
        if (deps.sbom && deps.sbom.generated && formatDate(deps.sbom.generated)) {
          frag.append(note(`SBOM generated ${formatDate(deps.sbom.generated)}.`));
        }
        if (deps.total > 0 && deps.sbom && deps.sbom.path) {
          try {
            const response = await fetch(`${base}${deps.sbom.path}`);
            if (!response.ok) throw new Error(`SBOM fetch failed: ${response.status}`);
            frag.append(table("Software dependencies", ["Dependency", "Version", "Relationship", "Ecosystem", "License"], dependencyRows(await response.json())));
          } catch (error) {
            console.error(error);
            frag.append(el("p", "Unable to retrieve the dependency list."));
          }
        }
      }

      frag.append(heading("Bundled components", 1));
      const bundled = entry.bundled;
      if (bundled && bundled.status === "success" && bundled.components.length) {
        frag.append(note("Libraries and assets copied into this application's repository. GitHub's dependency graph does not detect these."));
        frag.append(
          table("Bundled components", ["Component", "Version", "License"], bundled.components.map((c) => {
            let name = c.name;
            if (componentLinks[c.name]) {
              name = el("a", c.name);
              name.href = componentLinks[c.name];
            }
            return [name, c.version || "Not provided", c.license || "Not provided"];
          }))
        );
      } else if (bundled && bundled.status === "none-detected") {
        frag.append(el("p", "None detected."));
      } else {
        frag.append(el("p", bundled ? "Unable to retrieve bundled components." : "Not available"));
      }
      return frag;
    }

    function renderSbom(entry, appId) {
      const frag = document.createDocumentFragment();
      frag.append(heading("Software bill of materials"));
      const sbom = entry.dependencies && entry.dependencies.status === "success" ? entry.dependencies.sbom : null;
      if (!sbom) {
        frag.append(el("p", "Not available"));
        return frag;
      }
      frag.append(
        el("p", "This application's software bill of materials (SBOM) is a machine-readable inventory of its software components and dependencies.")
      );
      frag.append(labelled("Format", sbom.format));
      frag.append(labelled("Version", sbom.version));
      if (sbom.generated && formatDate(sbom.generated)) frag.append(labelled("Generated", formatDate(sbom.generated)));
      frag.append(labelled("Packages", String(sbom.packages)));
      frag.append(labelled("Source", sbom.source));
      const link = el("a", "SBOM file (SPDX JSON)");
      link.href = `${base}${sbom.path}`;
      const p = document.createElement("p");
      p.append(link);
      frag.append(p);
      return frag;
    }

    function renderServices(entry) {
      const frag = document.createDocumentFragment();
      frag.append(heading("Services used"));
      const sv = entry.services;
      if (sv && sv.status === "documented" && sv.items.length) {
        frag.append(
          table(
            "Outside services this application uses",
            ["Service", "Purpose", "Called from", "Receives visitor data"],
            sv.items.map((s) => [s.name, s.purpose, s.runs === "browser" ? "Visitor's browser" : "Build only", s.visitorData ? "Yes" : "No"])
          )
        );
      } else if (sv && sv.status === "documented") {
        frag.append(el("p", "This application does not use outside services of its own."));
      } else if (sv && sv.status === "unavailable") {
        frag.append(el("p", "Unable to retrieve services."));
      } else {
        frag.append(el("p", "Not documented"));
      }
      frag.append(
        note("Every MarinOS application also reads MarinOS's shared data files and, for its Updates section, GitHub's public API for recent changes.")
      );
      return frag;
    }

    function renderAi(entry) {
      const frag = document.createDocumentFragment();
      frag.append(heading("AI"));
      const ai = entry.ai;
      if (ai && ai.status === "documented" && ai.used === true) {
        frag.append(labelled("Uses AI", "Yes"));
        if (ai.description) frag.append(el("p", ai.description));
        if (ai.provider) frag.append(labelled("Provider", ai.provider));
        if (ai.features && ai.features.length) {
          const label = document.createElement("p");
          label.append(el("strong", "Features:"));
          frag.append(label);
          const list = document.createElement("ul");
          ai.features.forEach((feature) => list.append(el("li", feature)));
          frag.append(list);
        }
      } else if (ai && ai.status === "documented" && ai.used === false) {
        frag.append(labelled("Uses AI", "No"));
        frag.append(el("p", "This application does not currently use AI as part of the deployed service."));
      } else if (ai && ai.status === "unavailable") {
        frag.append(labelled("AI use", "Unable to retrieve"));
      } else {
        frag.append(labelled("AI use", "Not documented"));
        frag.append(el("p", "AI usage has not yet been documented for this application."));
      }
      frag.append(note("AI here means AI functionality in the deployed application, not tools used to build it."));
      return frag;
    }

    async function resolveAppId() {
      const header = document.querySelector("marin-app-header");
      const direct =
        section.dataset.techAppId || (header ? normalizedAttribute(header, "app-id") : "") || document.body.dataset.appId || "";
      if (direct) return direct;
      const response = await fetch(CATALOG_URL);
      if (!response.ok) throw new Error(`catalog fetch failed: ${response.status}`);
      const current = window.location.href;
      const match = (await response.json()).find((item) => {
        const href = safeLinkUrl(item?.url);
        return href && current.startsWith(href);
      });
      return match ? match.id : "";
    }

    async function loadTech() {
      if (loaded) return;
      status.textContent = loadingMessage();
      try {
        const [appId, response] = await Promise.all([resolveAppId(), fetch(TECH_URL, { cache: "no-store" })]);
        loaded = true;
        if (response.status === 404) {
          status.textContent = "Technology information hasn't been collected yet.";
          return;
        }
        if (!response.ok) throw new Error(`tech fetch failed: ${response.status}`);
        const data = await response.json();
        licenseNames = (data && data.licenseNames) || {};
        componentLinks = {};
        Object.entries((data && data.apps) || {}).forEach(([id, item]) => {
          if (item && item.kind === "component" && item.name) componentLinks[item.name] = `${base}#tech-${id}`;
        });
        const entry = appId && data && data.apps ? data.apps[appId] : null;
        if (!entry) {
          status.textContent = "Technology information isn't available for this application yet.";
          return;
        }
        content.replaceChildren(renderLanguages(entry), await renderDependencies(entry), renderSbom(entry, appId), renderServices(entry), renderAi(entry));
        status.textContent = data.generatedAt && formatDate(data.generatedAt) ? `Data collected ${formatDate(data.generatedAt)}.` : "";
      } catch (error) {
        loaded = true;
        console.error(error);
        status.textContent = "Unable to retrieve technology information right now.";
      }
    }

    if (!section.hidden) loadTech();

    new MutationObserver(() => {
      if (!section.hidden) loadTech();
    }).observe(section, { attributes: true, attributeFilter: ["hidden"] });
  });

  // Preserve older initial-page icons that relied on CSS for presentation.
  // New app-owned icons must include the full canonical Lucide attributes.
  document.querySelectorAll(
    ".app-icon svg, .app-card__icon svg, .menu-toggle__caret"
  ).forEach(addLucideDefaults);

  // Declarative icons: an element with data-icon="name" gets that bundled Lucide icon before its content, and
  // data-icon-end="name" gets one after it (the "Learn more" arrow). The icon is decoration, so name the button
  // with aria-label (and title). Elements added later, such as buttons an app draws with script, are filled in too.
  // An unknown name is a console warning, never an error, so one typo cannot break a page.
  function applyDeclarativeIcons(root) {
    const found = root.nodeType === 1 && root.matches?.("[data-icon], [data-icon-end]") ? [root] : [];
    root.querySelectorAll?.("[data-icon], [data-icon-end]").forEach((element) => found.push(element));
    found.forEach((element) => {
      [["data-icon", "start"], ["data-icon-end", "end"]].forEach(([attribute, position]) => {
        const name = element.getAttribute(attribute);
        if (!name || element.querySelector(`:scope > svg[data-shell-icon="${position}"]`)) return;
        if (!LUCIDE_ICONS[name]) {
          console.warn(`[Marin App Shell ${SHELL_VERSION}] Unknown icon "${name}".`, element);
          return;
        }
        const icon = createLucideIcon(name);
        icon.setAttribute("data-shell-icon", position);
        if (position === "start") element.prepend(icon);
        else element.append(icon);
      });
    });
  }
  // ---- Link context ------------------------------------------------------------------------------------------------
  // A link says what it does before it is used: call, email, open a file (and which kind), or leave the site. Each kind
  // gets a Lucide icon people see (hidden from screen readers) and words everyone gets: a file's type and size are part
  // of the visible link text ("Budget (PDF, 4 MB)"); phone, email, map, feed and outside-site words are visually hidden.
  // Outside links open in the same tab; only feeds and maps keep a new tab, and say so. Other MarinOS apps and
  // marincounty.gov (with its subdomains) count as this site. Running it twice changes nothing.
  const LINK_FILE_TYPES = Object.freeze({
    pdf: ["PDF", "file-text", "application/pdf"],
    doc: ["Word", "file-text", "application/msword"],
    docx: ["Word", "file-text", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    odt: ["OpenDocument text", "file-text", "application/vnd.oasis.opendocument.text"],
    rtf: ["Rich text", "file-text", "application/rtf"],
    txt: ["Text file", "file-text", "text/plain"],
    xls: ["Excel", "file-spreadsheet", "application/vnd.ms-excel"],
    xlsx: ["Excel", "file-spreadsheet", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    ods: ["OpenDocument spreadsheet", "file-spreadsheet", "application/vnd.oasis.opendocument.spreadsheet"],
    csv: ["CSV", "file-spreadsheet", "text/csv"],
    tsv: ["TSV", "file-spreadsheet", "text/tab-separated-values"],
    ppt: ["PowerPoint", "presentation", "application/vnd.ms-powerpoint"],
    pptx: ["PowerPoint", "presentation", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
    odp: ["OpenDocument slides", "presentation", "application/vnd.oasis.opendocument.presentation"],
    json: ["JSON", "file-braces", "application/json"],
    geojson: ["GeoJSON", "file-braces", "application/geo+json"],
    xml: ["XML", "file-code", "application/xml"],
    kml: ["KML", "file-code", "application/vnd.google-earth.kml+xml"],
    md: ["Markdown", "file-code", "text/markdown"],
    zip: ["ZIP", "file-archive", "application/zip"],
    png: ["PNG image", "file-image", "image/png"],
    jpg: ["JPEG image", "file-image", "image/jpeg"],
    jpeg: ["JPEG image", "file-image", "image/jpeg"],
    gif: ["GIF image", "file-image", "image/gif"],
    webp: ["WebP image", "file-image", "image/webp"],
    svg: ["SVG image", "file-image", "image/svg+xml"],
    ics: ["Calendar file", "calendar-plus", "text/calendar"],
  });
  const LINK_KINDS = Object.freeze({
    phone: ["phone", "phone"],
    sms: ["message-square", "text message"],
    email: ["mail", "email"],
    feed: ["rss", "RSS feed"],
    map: ["signpost", "map"],
    calendar: ["calendar-plus", "calendar"],
  });
  const LINK_SKIP_INSIDE = "[data-link-context='off'], header, footer, nav, [role='tablist'], [role='menu'], .menu";
  const LINK_SKIP_SELF = "[role='button'], [role='tab'], [role='menuitem'], .action-button, .primary, .secondary, .skip-link, .feedback-link, .app-link";

  // Our own sites: this page's, every MarinOS site's domain in the catalog, County domains and this computer.
  function linkIsOurHost(host) {
    const name = String(host || "").toLowerCase();
    if (!name || name === window.location.hostname.toLowerCase() || name === "localhost" || name === "127.0.0.1" ||
      name === "marincounty.gov" || name.endsWith(".marincounty.gov")) return true;
    return [...marinosSites.values()].some((url) => {
      try { return new URL(url).hostname.toLowerCase() === name; } catch { return false; }
    });
  }

  function linkIsMap(url) {
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    return host === "maps.google.com" || host === "maps.apple.com" || host === "openstreetmap.org" ||
      (/^google\.[a-z.]+$/.test(host) && url.pathname.startsWith("/maps")) || (host === "bing.com" && url.pathname.startsWith("/maps"));
  }

  function linkFileSize(value) {
    const text = String(value || "").trim();
    if (!/^\d+$/.test(text)) return text;
    const bytes = Number(text);
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${Number((bytes / 1024 / 1024).toFixed(1))} MB`;
  }

  /** What a link is: { icon, words (hidden), file ([label, icon, mime]), external, newTab }, or null to leave it alone. */
  function linkContextOf(link) {
    const href = link.getAttribute("href");
    if (!href || href.startsWith("#") || link.closest(LINK_SKIP_INSIDE) || link.matches(LINK_SKIP_SELF)) return null;
    if (!link.textContent.trim() || link.querySelector("svg:not([data-link-icon]), img, canvas, video, picture")) return null;
    let url;
    try { url = new URL(href, document.baseURI); } catch { return null; }
    const scheme = url.protocol.replace(/:$/, "").toLowerCase();
    const extension = (url.pathname.match(/\.([a-z0-9]+)$/i)?.[1] || "").toLowerCase();
    const type = (link.getAttribute("type") || "").toLowerCase();
    let kind = (link.dataset.linkKind || "").toLowerCase();
    if (!kind) {
      if (scheme === "tel") kind = "phone";
      else if (scheme === "sms") kind = "sms";
      else if (scheme === "mailto") kind = "email";
      else if (scheme === "geo") kind = "map";
      else if (scheme === "webcal") kind = "calendar";
      else if (scheme !== "http" && scheme !== "https") return null;
      else if (/rss|atom/.test(type) || /^(rss|atom)$/.test(extension) || /\/(rss|feed|atom)(\.xml)?$/i.test(url.pathname)) kind = "feed";
      else if (linkIsMap(url)) kind = "map";
      else if (LINK_FILE_TYPES[extension]) kind = extension;
      else kind = Object.keys(LINK_FILE_TYPES).find((key) => LINK_FILE_TYPES[key][2] === type) || "";
    }
    const web = scheme === "http" || scheme === "https";
    const external = kind === "external" || (web && !linkIsOurHost(url.hostname));
    const keepsNewTab = kind === "feed" || kind === "map";
    return {
      kind,
      icon: LINK_KINDS[kind]?.[0] || LINK_FILE_TYPES[kind]?.[1] || "",
      words: LINK_KINDS[kind]?.[1] || "",
      file: LINK_FILE_TYPES[kind] || null,
      external,
      newTab: link.target === "_blank" && (keepsNewTab || !external),
    };
  }

  function linkTextNodes(link) {
    const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => node.textContent.trim() && !node.parentElement.closest(".visually-hidden") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes;
  }

  // Keeps an icon on the same line as the word beside it, so it never wraps onto a line alone.
  function linkGlueIcon(link, icon, position) {
    const nodes = linkTextNodes(link);
    const node = position === "start" ? nodes[0] : nodes[nodes.length - 1];
    const glue = document.createElement("span");
    glue.className = "link-context-nowrap";
    glue.dataset.linkContextPart = "";
    if (!node) {
      glue.append(icon);
      if (position === "start") link.prepend(glue); else link.append(glue);
      return;
    }
    const text = node.textContent;
    let word;
    if (position === "start") {
      const lead = text.match(/^\s*/)[0].length;
      word = lead ? node.splitText(lead) : node;
      const end = word.textContent.search(/\s/);
      if (end > 0) word.splitText(end);
    } else {
      const kept = text.replace(/\s+$/, "").length;
      if (kept < text.length) node.splitText(kept);
      const start = node.textContent.search(/\S+$/);
      word = start > 0 ? node.splitText(start) : node;
    }
    word.replaceWith(glue);
    if (position === "start") glue.append(icon, word); else glue.append(word, icon);
  }

  function linkMentions(text, names) {
    return names.some((name) => name && new RegExp(`(^|[^a-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`, "i").test(text));
  }

  /** Adds the icon, words and rel/type attributes to every link inside `root` (or to `root` when it is a link). */
  function marinLinkContext(root) {
    root = root || document;
    const links = root.matches?.("a[href]") ? [root] : [...(root.querySelectorAll?.("a[href]") || [])];
    links.forEach((link) => {
      if (link.querySelector("[data-link-context-part]")) return;
      const context = linkContextOf(link);
      if (!context) return;
      const rel = link.relList;
      if (context.external) rel.add("external");
      if (link.target === "_blank" && !context.newTab) link.removeAttribute("target");
      if (link.target === "_blank") rel.add("noopener", "noreferrer");
      if (context.file && !link.hasAttribute("type")) link.setAttribute("type", context.file[2]);
      if (!context.icon && !context.file && !context.external && !context.newTab) return;
      const labelled = link.hasAttribute("aria-label");
      const said = [];
      // The file's type and size are visible words, unless the link text already names the type.
      if (context.file) {
        const size = linkFileSize(link.dataset.linkSize);
        const named = linkMentions(link.textContent, [context.file[0], context.kind]);
        const words = named ? size : [context.file[0], size].filter(Boolean).join(", ");
        if (words) {
          const type = document.createElement("span");
          type.className = "link-context-type";
          type.dataset.linkContextPart = "";
          type.textContent = ` (${words})`;
          link.append(type);
          said.push(words);
        }
      }
      const hidden = [context.words, context.external && "external site", context.newTab && "opens in a new tab"].filter(Boolean);
      if (context.icon) {
        const icon = linkContextIcon(context.icon);
        icon.dataset.linkIcon = "start";
        linkGlueIcon(link, icon, "start");
      }
      if (context.external || context.newTab) {
        const icon = linkContextIcon("external-link");
        icon.dataset.linkIcon = "end";
        linkGlueIcon(link, icon, "end");
      }
      if (hidden.length) {
        const words = `(${hidden.join(", ")})`;
        if (!labelled) {
          const span = document.createElement("span");
          span.className = "visually-hidden";
          span.dataset.linkContextPart = "";
          span.textContent = ` ${words}`;
          link.append(span);
        }
        said.push(hidden.join(", "));
      }
      // aria-label replaces the link's content, so the same words go into it.
      if (labelled && said.length) {
        const label = link.getAttribute("aria-label");
        const add = said.filter((words) => !label.includes(words)).map((words) => `(${words})`).join(" ");
        if (add) link.setAttribute("aria-label", `${label} ${add}`);
      }
    });
  }
  window.marinLinkContext = marinLinkContext;

  function linkContextIcon(name) {
    return createLucideIcon(name, "link-context-icon");
  }
  // Safari with VoiceOver stops calling a list with no bullets a list, unless its role says so.
  const CARD_LISTS = "ul.search-results-list:not([role]), ul.directory-grid:not([role])";
  function cardListRoles(root) {
    if (root.matches?.(CARD_LISTS)) root.setAttribute("role", "list");
    root.querySelectorAll(CARD_LISTS).forEach((list) => list.setAttribute("role", "list"));
  }
  applyDeclarativeIcons(document);
  marinLinkContext(document);
  cardListRoles(document);
  new MutationObserver((records) => {
    records.forEach((record) => {
      // An app that rewrites a button's words (textContent) removes the icon with them: draw it again.
      if (record.removedNodes.length && record.target.matches?.("[data-icon], [data-icon-end]")) applyDeclarativeIcons(record.target);
      record.addedNodes.forEach((node) => {
        if (node.nodeType === 1) {
          applyDeclarativeIcons(node);
          marinLinkContext(node);
          cardListRoles(node);
        }
      });
      // A link whose words an app rewrote lost its icon and words with them: add them again.
      const link = record.target.nodeType === 1 ? record.target.closest("a[href]") : null;
      if (link && record.addedNodes.length) marinLinkContext(link);
    });
  }).observe(document.documentElement, { childList: true, subtree: true });

  document.documentElement.dataset.marinShellVersion = SHELL_VERSION;
  document.documentElement.dataset.marinUiVersion = MARIN_UI_VERSION;
  window.MarinAppShell = Object.freeze({
    version: SHELL_VERSION,
    marinUiVersion: MARIN_UI_VERSION,
    components: Object.freeze(componentDefinitions.map(([name]) => name)),
    loadingMessage,
    icon: (name, className = "") => lucideMarkup(name, className),
  });
  document.dispatchEvent(
    new CustomEvent("marinos:shell-ready", {
      detail: { version: SHELL_VERSION, marinUiVersion: MARIN_UI_VERSION },
    })
  );
})();
