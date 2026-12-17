// Marin App Shell 3.17.0: install, offline use and updates for one app (marin.yml pwa:).
// install.py writes this file as the app's sw.js. Do not edit sw.js: change pwa: in marin.yml and install the shell again.
//
// offline: none   no saved files; the worker only removes this app's old saved files.
// offline: shell  pages, styles, scripts, fonts and pictures open offline; data needs a connection.
// offline: full   the app's own files and its own data open offline.
//
// The network comes first, so a connected device always gets the published files. A saved copy is used only when the
// network fails, answers with a server error or does not answer in time. A page that had to be opened that way gets the
// rest of its files from the saved copy at once, so a weak connection is waited for once, not for every file. Its data
// still tries the network first.
//
// Never saved: requests to other sites, anything that is not a GET, requests that sign in or ask for part of a file,
// responses marked no-store or private, and redirected responses.
//
// Apps may share one web address, so every cache name starts with the repo name and a colon, and no other is touched.
const CONFIG = {
  "repo": "marin-anonymizer",
  "version": "3.17.0-198b101855eb",
  "mode": "full",
  "dataTypes": [
    "json",
    "csv",
    "tsv",
    "xml",
    "geojson",
    "yml",
    "yaml",
    "txt",
    "pdf"
  ],
  "files": [
    "./",
    "assets/app.css",
    "assets/app.js",
    "assets/csv.js",
    "assets/samples.js",
    "libs/xlsx.full.min.js",
    "marin.yml",
    "security.json",
    "vendor/fonts/Jost-wght.ttf",
    "vendor/fonts/open-sans/OpenSans-VariableFont_wdth,wght.woff2",
    "vendor/marinos/card.js",
    "vendor/marinos/marincharts.js",
    "vendor/marinos/marinos.css",
    "vendor/marinos/marinos.js"
  ]
};
const PREFIX = `${CONFIG.repo}:`;
const CACHE = `${PREFIX}${CONFIG.version}`;
// Caches an app made before the shared worker: "<repo>-v1".
const OLD_CACHE = new RegExp(`^${CONFIG.repo}-v\\d+$`);
// How long a weak connection may take before the saved copy is shown.
const TIMEOUT_MS = 5000;
const DATA = new RegExp(`\\.(?:${CONFIG.dataTypes.join("|")})$`, "i");

self.addEventListener("install", (event) => {
  if (CONFIG.mode === "none") return;
  // reload: save what the server has now, not what the browser happened to keep.
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(CONFIG.files.map((file) => new Request(file, { cache: "reload" })))));
  // A new version waits until the page offers "Update now" or every window of the app is closed.
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names
      .filter((name) => (name.startsWith(PREFIX) && name !== CACHE) || OLD_CACHE.test(name))
      .map((name) => caches.delete(name))))
    .then(() => self.clients.claim()));
});

self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  if (type === "marin-pwa-update") self.skipWaiting();
  if (type === "marin-pwa-mode" && event.ports[0]) event.ports[0].postMessage({ mode: CONFIG.mode, version: CONFIG.version });
});

if (CONFIG.mode !== "none") {
  // A saved response is marked, so a page can say that it is showing a saved copy.
  const marked = (response) => {
    const headers = new Headers(response.headers);
    headers.set("X-Saved-Copy", "1");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  };

  const saveable = (response) => {
    if (!response.ok || response.redirected || response.type !== "basic") return false;
    const control = (response.headers.get("Cache-Control") || "").toLowerCase();
    return !/\b(?:no-store|private)\b/.test(control);
  };

  // Pages that were opened from the saved copy. The list is lost when the browser stops the worker, which only means the
  // network is tried first again.
  const savedPages = new Set();

  const answer = async (event, isData) => {
    const { request } = event;
    const cache = await caches.open(CACHE);
    // One saved page and file answers any query string, such as a filtered list's address.
    const saved = () => cache.match(request, { ignoreSearch: true });
    const network = fetch(request, { cache: "no-cache" }).then(async (response) => {
      if (saveable(response)) {
        const key = new URL(request.url);
        key.search = "";
        await cache.put(key.href, response.clone()).catch(() => {});
      }
      return response;
    });
    // A slow answer still gets saved after the saved copy has been shown.
    event.waitUntil(network.catch(() => {}));
    const fallBack = (copy) => {
      if (request.mode === "navigate") savedPages.add(event.resultingClientId);
      return marked(copy);
    };
    // Never for a new page (a link or reload from a saved page) or data: they try the network first, like any other.
    if (request.mode !== "navigate" && !isData && savedPages.has(event.clientId)) {
      const copy = await saved();
      if (copy) return marked(copy);
    }
    const slow = new Promise((resolve) => setTimeout(resolve, TIMEOUT_MS));
    try {
      const first = await Promise.race([network, slow]);
      // A server error is no better than no answer.
      if (first && first.status < 500) return first;
      const copy = await saved();
      return copy ? fallBack(copy) : await network;
    } catch (error) {
      const copy = await saved();
      return copy ? fallBack(copy) : Response.error();
    }
  };

  self.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
    if (request.headers.has("Authorization") || request.headers.has("Range")) return;
    const isData = request.mode !== "navigate" && DATA.test(new URL(request.url).pathname);
    // offline: shell leaves data to the network.
    if (isData && CONFIG.mode !== "full") return;
    event.respondWith(answer(event, isData));
  });
}
