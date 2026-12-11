(() => {
  "use strict";

  const SUPPORTED_EXTENSIONS = new Set(["csv", "json", "xlsx"]);
  const YIELD_INTERVAL = 250;

  const ACTIONS = [
    ["none", "Leave unchanged"],
    ["hash", "Hash with SHA-256"],
    ["redact", "Redact"],
    ["fake_name", "Synthetic full name"],
    ["fake_email", "Synthetic email address"],
    ["fake_phone", "Synthetic phone number"],
    ["fake_address", "Synthetic street address"],
    ["fake_date", "Synthetic past date"]
  ];

  const state = {
    file: null,
    data: [],
    headers: [],
    extension: "",
    sourceMeta: {},
    sheets: [],
    worksheetScope: "all",
    mappingSelections: new Map(),
    isBusy: false,
  };

  // The shell runs the steps; the app says when Upload and the field step are completed (data-steps-complete="app").
  const steps = marinSteps(document.querySelector("nav[data-steps]"));

  const elements = {
    body: document.body,
    dropzone: document.getElementById("dropzone"),
    chooseFileButton: document.getElementById("choose-file-button"),
    clearFileButton: document.getElementById("clear-file-button"),
    fileInput: document.getElementById("file-input"),
    fileSummary: document.getElementById("file-summary"),
    fileName: document.getElementById("file-name"),
    fileMeta: document.getElementById("file-meta"),
    worksheetControls: document.getElementById("worksheet-controls"),
    worksheetSelect: document.getElementById("worksheet-select"),
    worksheetHelp: document.getElementById("worksheet-help"),
    mappingRows: document.getElementById("mapping-rows"),
    mappingSelectionStatus: document.getElementById("mapping-selection-status"),
    bulkAction: document.getElementById("bulk-action"),
    processButton: document.getElementById("process-button"),
    resetMappingsButton: document.getElementById("reset-mappings-button"),
    progressWrap: document.getElementById("progress-wrap"),
    progress: document.getElementById("progress"),
    progressText: document.getElementById("progress-text"),
    status: document.getElementById("app-status-message")
  };

  function setStatus(message, type = "info") {
    const trimmed = String(message || "").trim();
    if (trimmed) {
      elements.status.textContent = message;
      elements.status.className = `app-alert app-alert--${type}`;
      elements.status.hidden = false;
    } else {
      elements.status.textContent = "";
      elements.status.hidden = true;
    }
  }

  function clearStatus() {
    setStatus("", "info");
  }

  function getExtension(filename) {
    const lastSegment = String(filename || "").split(/[\\/]/).pop() || "";
    const dotIndex = lastSegment.lastIndexOf(".");
    return dotIndex > -1 ? lastSegment.slice(dotIndex + 1).toLowerCase() : "";
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 bytes";
    const units = ["bytes", "KB", "MB", "GB", "TB"];
    let value = bytes;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
      value /= 1024;
      unitIndex += 1;
    }
    const decimals = unitIndex === 0 || value >= 100 ? 0 : 1;
    return `${value.toFixed(decimals)} ${units[unitIndex]}`;
  }

  function pluralize(count, singular, plural = `${singular}s`) {
    return `${count.toLocaleString()} ${count === 1 ? singular : plural}`;
  }

  function isBlank(value) {
    return value === null || value === undefined || (typeof value === "string" && value.length === 0);
  }

  function canonicalValue(value) {
    if (value === null) return "null:null";
    if (typeof value === "object") {
      try {
        return `object:${JSON.stringify(value)}`;
      } catch {
        return `object:${String(value)}`;
      }
    }
    return `${typeof value}:${String(value)}`;
  }

  function yieldToBrowser() {
    return new Promise((resolve) => requestAnimationFrame(resolve));
  }

  function triggerDownload(blob, filename) {
    marinDownload({ content: blob, name: filename });
  }

  function safeOutputFilename(filename, extension) {
    const safeName = String(filename || `data.${extension}`)
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
      .replace(/^\.+/, "")
      .trim() || `data.${extension}`;
    const suffix = `.${extension}`;
    const base = safeName.toLowerCase().endsWith(suffix) ? safeName.slice(0, -suffix.length) : safeName;
    return `${base}-anonymized${suffix}`;
  }

  function updateProgress(completed, total, message) {
    const safeTotal = Math.max(total, 1);
    const safeCompleted = Math.min(Math.max(completed, 0), safeTotal);
    const percent = Math.round((safeCompleted / safeTotal) * 100);
    elements.progress.max = safeTotal;
    elements.progress.value = safeCompleted;
    elements.progressText.textContent = `${percent}% - ${message}`;
  }

  function setBusy(busy) {
    state.isBusy = busy;
    elements.chooseFileButton.disabled = busy;
    elements.clearFileButton.disabled = busy || !state.file;
    elements.fileInput.disabled = busy;
    elements.worksheetSelect.disabled = busy || !state.file;
    elements.bulkAction.disabled = busy || !state.file;
    elements.resetMappingsButton.disabled = busy || !state.file;
    elements.mappingRows.querySelectorAll("select").forEach((select) => {
      select.disabled = busy;
    });
    updateActionState();
  }

  function getMappings() {
    const mappings = new Map();
    elements.mappingRows.querySelectorAll("select[data-column]").forEach((select) => {
      if (select.value !== "none") mappings.set(select.dataset.column, select.value);
    });
    return mappings;
  }

  function updateActionState() {
    const selectedCount = getMappings().size;
    const hasFile = Boolean(state.file && getActiveRowCount() && state.headers.length);
    // The field step is completed once at least one field will change; Download needs it.
    steps.setComplete("fields", hasFile && selectedCount > 0);
    elements.processButton.disabled = state.isBusy || !hasFile || selectedCount === 0;
    elements.clearFileButton.disabled = state.isBusy || !state.file;
    elements.resetMappingsButton.disabled = state.isBusy || !hasFile;
    elements.mappingSelectionStatus.textContent = selectedCount === 0
      ? "No fields selected for anonymization."
      : `${pluralize(selectedCount, "field")} will be changed.`;
  }

  function buildActionSelect(column, index) {
    const select = document.createElement("select");
    select.id = `mapping-action-${index}`;
    select.dataset.column = column;

    ACTIONS.forEach(([value, label], actionIndex) => {
      if (actionIndex === 3) {
        const group = document.createElement("optgroup");
        group.label = "Synthetic values";
        ACTIONS.slice(3).forEach(([groupValue, groupLabel]) => {
          const option = document.createElement("option");
          option.value = groupValue;
          option.textContent = groupLabel;
          group.append(option);
        });
        select.append(group);
        return;
      }
      if (actionIndex > 3) return;
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      select.append(option);
    });

    select.addEventListener("change", () => {
      state.mappingSelections.set(column, select.value);
      elements.bulkAction.value = "";
      updateActionState();
    });
    return select;
  }

  function renderMappings(savedSelections = state.mappingSelections) {
    elements.mappingRows.replaceChildren();
    const fragment = document.createDocumentFragment();

    state.headers.forEach((header, index) => {
      const row = document.createElement("tr");
      const nameCell = document.createElement("td");
      const actionCell = document.createElement("td");
      const label = document.createElement("label");
      const select = buildActionSelect(header, index);
      if (savedSelections.has(header)) select.value = savedSelections.get(header);

      label.className = "anonymizer-field-name";
      label.htmlFor = select.id;
      label.textContent = header;
      nameCell.append(label);
      actionCell.append(select);
      row.append(nameCell, actionCell);
      fragment.append(row);
    });

    elements.mappingRows.append(fragment);
    elements.bulkAction.value = "";
    updateActionState();
  }

  function collectHeaders(rows) {
    const headers = [];
    const seen = new Set();
    rows.forEach((row) => {
      Object.keys(row).forEach((key) => {
        if (seen.has(key)) return;
        seen.add(key);
        headers.push(key);
      });
    });
    return headers;
  }

  function normalizeRows(value, sourceLabel) {
    if (!Array.isArray(value)) {
      throw new Error(`${sourceLabel} must contain an array of records.`);
    }
    const rows = value.filter((row) => row !== null && typeof row === "object" && !Array.isArray(row));
    if (rows.length !== value.length) {
      throw new Error(`${sourceLabel} must contain only object records.`);
    }
    if (!rows.length) throw new Error("The file does not contain any data rows.");
    const headers = collectHeaders(rows);
    if (!headers.length) throw new Error("The file does not contain any field names.");
    return { rows, headers };
  }

  function getActiveSheets() {
    if (state.extension !== "xlsx") return [];
    if (state.worksheetScope === "all") return state.sheets;
    const index = Number.parseInt(state.worksheetScope, 10);
    return Number.isInteger(index) && state.sheets[index] ? [state.sheets[index]] : [];
  }

  function collectSheetHeaders(sheets) {
    const headers = [];
    const seen = new Set();
    sheets.forEach((sheet) => {
      sheet.headers.forEach((header) => {
        if (seen.has(header)) return;
        seen.add(header);
        headers.push(header);
      });
    });
    return headers;
  }

  function getActiveRowCount() {
    if (state.extension !== "xlsx") return state.data.length;
    return getActiveSheets().reduce((total, sheet) => total + sheet.data.length, 0);
  }

  async function parseCsv(file) {
    const { text } = await marinReadText(file);
    const { records, unevenRows } = window.AnonymizerCsv.parse(text);
    const normalized = normalizeRows(records, "The CSV file");
    return {
      data: normalized.rows,
      headers: normalized.headers,
      meta: { format: "CSV", warningCount: unevenRows }
    };
  }

  async function parseJson(file) {
    let parsed;
    try {
      parsed = JSON.parse((await marinReadText(file)).text);
    } catch (error) {
      throw new Error(`The JSON file is not valid: ${error.message}`);
    }
    const normalized = normalizeRows(parsed, "The JSON file");
    return {
      data: normalized.rows,
      headers: normalized.headers,
      meta: { format: "JSON" }
    };
  }

  // The Excel reader (336 KB) is needed only for an Excel file, so it is fetched then, once, and not with the page.
  let excelReader = null;
  function loadExcelReader() {
    if (!excelReader) {
      excelReader = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "libs/xlsx.full.min.js";
        script.onload = resolve;
        script.onerror = () => { excelReader = null; reject(new Error("The Excel reader did not load. Reload the page and try again.")); };
        document.head.append(script);
      });
    }
    return excelReader;
  }

  async function parseXlsx(file) {
    if (!window.XLSX) await loadExcelReader();
    const workbook = window.XLSX.read(await file.arrayBuffer(), { type: "array" });
    if (!workbook.SheetNames.length) throw new Error("The workbook does not contain a worksheet.");

    const sheets = workbook.SheetNames.map((sheetName, index) => {
      const worksheet = workbook.Sheets[sheetName];
      const hidden = Number(workbook.Workbook?.Sheets?.[index]?.Hidden) || 0;
      const rows = window.XLSX.utils.sheet_to_json(worksheet, { defval: "", raw: false });
      if (!rows.length) return { name: sheetName, data: [], headers: [], hidden };
      const normalized = normalizeRows(rows, `Worksheet "${sheetName}"`);
      return { name: sheetName, data: normalized.rows, headers: normalized.headers, hidden };
    });

    const populatedSheets = sheets.filter((sheet) => sheet.data.length && sheet.headers.length);
    if (!populatedSheets.length) throw new Error("The workbook does not contain any data rows.");

    return {
      data: [],
      headers: collectSheetHeaders(populatedSheets),
      sheets,
      meta: {
        format: "Excel workbook",
        sheetCount: sheets.length,
        rowCount: sheets.reduce((total, sheet) => total + sheet.data.length, 0)
      }
    };
  }

  async function parseFile(file, extension) {
    if (extension === "csv") return parseCsv(file);
    if (extension === "json") return parseJson(file);
    if (extension === "xlsx") return parseXlsx(file);
    throw new Error("Choose a CSV, JSON, or XLSX file.");
  }

  // A file dropped while another tab (About, Updates) is open brings the steps back.
  function showStartTab() {
    if (document.getElementById("start").hidden) window.location.hash = "upload";
  }

  function renderWorksheetControls() {
    elements.worksheetSelect.replaceChildren();
    if (state.extension !== "xlsx" || state.sheets.length < 2) {
      elements.worksheetControls.hidden = true;
      return;
    }

    const allOption = document.createElement("option");
    allOption.value = "all";
    allOption.textContent = `All worksheets (${state.sheets.length})`;
    elements.worksheetSelect.append(allOption);

    state.sheets.forEach((sheet, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      const visibility = sheet.hidden === 2 ? ", very hidden" : sheet.hidden === 1 ? ", hidden" : "";
      option.textContent = `${sheet.name} (${pluralize(sheet.data.length, "row")}${visibility})`;
      option.disabled = !sheet.data.length || !sheet.headers.length;
      elements.worksheetSelect.append(option);
    });

    elements.worksheetSelect.value = state.worksheetScope;
    elements.worksheetControls.hidden = false;
    updateWorksheetHelp();
  }

  function updateWorksheetHelp() {
    if (state.extension !== "xlsx") {
      elements.worksheetHelp.textContent = "";
      return;
    }
    if (state.worksheetScope === "all") {
      elements.worksheetHelp.textContent = "Field choices apply to matching field names across all worksheets. Empty worksheets are included in the downloaded workbook.";
      return;
    }
    const sheet = getActiveSheets()[0];
    elements.worksheetHelp.textContent = sheet
      ? `Only the ${sheet.name} worksheet will be included in the downloaded workbook.`
      : "";
  }

  function renderFileSummary() {
    const details = [
      state.sourceMeta.format,
      formatBytes(state.file.size)
    ];

    if (state.extension === "xlsx") {
      const activeSheets = getActiveSheets();
      details.push(pluralize(state.sheets.length, "worksheet"));
      if (state.worksheetScope === "all") {
        details.push("all worksheets");
        details.push(pluralize(getActiveRowCount(), "row"));
        details.push(`${pluralize(state.headers.length, "unique field")}`);
      } else if (activeSheets[0]) {
        details.push(`worksheet: ${activeSheets[0].name}`);
        details.push(pluralize(activeSheets[0].data.length, "row"));
        details.push(pluralize(activeSheets[0].headers.length, "field"));
      }
    } else {
      details.push(pluralize(state.data.length, "row"));
      details.push(pluralize(state.headers.length, "field"));
    }

    elements.fileName.textContent = state.file.name;
    elements.fileMeta.textContent = details.join(" | ");
    elements.fileSummary.hidden = false;
  }

  async function loadFile(file) {
    if (!(file instanceof File) || state.isBusy) return;
    const extension = getExtension(file.name);
    showStartTab();

    if (!SUPPORTED_EXTENSIONS.has(extension)) {
      setStatus("Choose a CSV, JSON, or XLSX file.", "danger");
      return;
    }
    if (file.size === 0) {
      setStatus("The selected file is empty.", "danger");
      return;
    }

    setBusy(true);
    elements.progressWrap.hidden = false;
    updateProgress(0, 1, `Reading ${file.name}`);
    setStatus(`Reading ${file.name}...`, "info");

    try {
      const parsed = await parseFile(file, extension);
      state.file = file;
      state.extension = extension;
      state.data = parsed.data;
      state.headers = parsed.headers;
      state.sourceMeta = parsed.meta;
      state.sheets = parsed.sheets || [];
      state.worksheetScope = "all";
      state.mappingSelections.clear();
      if (extension === "xlsx") state.headers = collectSheetHeaders(getActiveSheets());
      renderWorksheetControls();
      renderFileSummary();
      renderMappings();
      updateProgress(1, 1, "File ready");
      const warningText = parsed.meta.warningCount
        ? ` ${pluralize(parsed.meta.warningCount, "row")} ${parsed.meta.warningCount === 1 ? "has" : "have"} more or fewer cells than the header; review the output carefully.`
        : "";
      setStatus(`${file.name} is ready. Choose how to anonymize each field.${warningText}`, parsed.meta.warningCount ? "warning" : "success");
      steps.setComplete("upload");
      steps.go("fields");
    } catch (error) {
      resetFile({ keepStatus: true });
      setStatus(error?.message || "The file could not be read.", "danger");
    } finally {
      elements.progressWrap.hidden = true;
      setBusy(false);
    }
  }

  function resetMappings() {
    state.mappingSelections.clear();
    elements.mappingRows.querySelectorAll("select").forEach((select) => {
      select.value = "none";
    });
    elements.bulkAction.value = "";
    updateActionState();
    setStatus("Field choices reset.", "info");
  }

  function resetFile(options = {}) {
    state.file = null;
    state.data = [];
    state.headers = [];
    state.extension = "";
    state.sourceMeta = {};
    state.sheets = [];
    state.worksheetScope = "all";
    state.mappingSelections.clear();
    elements.fileInput.value = "";
    elements.fileSummary.hidden = true;
    elements.fileName.textContent = "";
    elements.fileMeta.textContent = "";
    elements.worksheetSelect.replaceChildren();
    elements.worksheetHelp.textContent = "";
    elements.worksheetControls.hidden = true;
    elements.mappingRows.replaceChildren();
    elements.bulkAction.value = "";
    steps.setComplete("upload", false);
    elements.progressWrap.hidden = true;
    if (!options.keepStatus) clearStatus();
    setBusy(false);
  }

  // SHA-256 of the value's UTF-8 text, as lowercase hex. The same value gives the same hash in every download and release.
  async function hashValue(value) {
    const input = typeof value === "object" ? canonicalValue(value) : String(value);
    // Half of a character pair has no UTF-8 form; encoding it would give different values the same hash.
    if (/\p{Surrogate}/u.test(input)) throw new Error("A value has a broken character and cannot be hashed.");
    // Browsers leave the hash out of pages that are not on https, localhost or the computer itself.
    if (!window.crypto?.subtle) throw new Error("Hashing needs a secure page. Open this app with an https address.");
    const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  // The same value gets the same replacement. Different values get different ones while unused samples are easy to find.
  function syntheticValue(value, rule, cache) {
    const key = canonicalValue(value);
    if (!cache.values.has(key)) {
      let sample = window.AnonymizerSamples.make(rule);
      for (let tries = 0; rule !== "fake_date" && cache.used.has(sample) && tries < 20; tries += 1) {
        sample = window.AnonymizerSamples.make(rule);
      }
      cache.used.add(sample);
      cache.values.set(key, sample);
    }
    return cache.values.get(key);
  }

  function transformValue(value, rule, cache) {
    if (isBlank(value)) return value;
    if (rule === "hash") return hashValue(value);
    if (rule === "redact") return "---REDACTED---";
    return syntheticValue(value, rule, cache);
  }

  function createReplacementCaches(mappings) {
    const replacementCaches = new Map();
    mappings.forEach((rule, column) => {
      if (rule.startsWith("fake_")) replacementCaches.set(`${column}\u0000${rule}`, { values: new Map(), used: new Set() });
    });
    return replacementCaches;
  }

  async function transformRows(rows, mappings, replacementCaches, progressState, sheetName = "") {
    const output = [];
    for (let start = 0; start < rows.length; start += YIELD_INTERVAL) {
      const hashes = [];
      rows.slice(start, start + YIELD_INTERVAL).forEach((sourceRow) => {
        const newRow = { ...sourceRow };
        mappings.forEach((rule, column) => {
          if (!Object.prototype.hasOwnProperty.call(newRow, column)) return;
          const cache = rule.startsWith("fake_")
            ? replacementCaches.get(`${column}\u0000${rule}`)
            : null;
          const result = transformValue(newRow[column], rule, cache);
          if (result instanceof Promise) hashes.push(result.then((hash) => { newRow[column] = hash; }));
          else newRow[column] = result;
        });
        output.push(newRow);
        progressState.completed += 1;
      });
      // The browser hashes in the background; no row is exported until its hashes are in.
      await Promise.all(hashes);

      const context = sheetName ? ` in ${sheetName}` : "";
      updateProgress(
        progressState.completed,
        progressState.total,
        `${pluralize(progressState.completed, "row")} processed${context}`
      );
      await yieldToBrowser();
    }
    return output;
  }

  async function transformData(mappings) {
    const replacementCaches = createReplacementCaches(mappings);
    const progressState = { completed: 0, total: state.data.length };
    return transformRows(state.data, mappings, replacementCaches, progressState);
  }

  async function transformWorkbook(mappings) {
    const replacementCaches = createReplacementCaches(mappings);
    const activeSheets = getActiveSheets();
    const progressState = { completed: 0, total: getActiveRowCount() };
    const outputSheets = [];

    for (const sheet of activeSheets) {
      if (!sheet.data.length) {
        outputSheets.push({ ...sheet, data: [] });
        continue;
      }
      const data = await transformRows(
        sheet.data,
        mappings,
        replacementCaches,
        progressState,
        sheet.name
      );
      outputSheets.push({ ...sheet, data });
    }
    return outputSheets;
  }

  function exportData(data, extension, filename) {
    let blob;
    if (extension === "json") {
      blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
    } else if (extension === "csv") {
      const csv = window.AnonymizerCsv.stringify(data, state.headers);
      blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    } else {
      throw new Error("The output format is not supported.");
    }
    triggerDownload(blob, filename);
    return blob.size;
  }

  function exportWorkbook(sheets, filename) {
    const workbook = window.XLSX.utils.book_new();
    sheets.forEach((sheet) => {
      const worksheet = sheet.data.length
        ? window.XLSX.utils.json_to_sheet(sheet.data, { header: sheet.headers })
        : window.XLSX.utils.aoa_to_sheet([]);
      window.XLSX.utils.book_append_sheet(workbook, worksheet, sheet.name);
    });
    workbook.Workbook = workbook.Workbook || {};
    workbook.Workbook.Sheets = sheets.map((sheet) => ({
      name: sheet.name,
      Hidden: sheet.hidden || 0
    }));
    const output = window.XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    const blob = new Blob(
      [output],
      { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }
    );
    triggerDownload(blob, filename);
    return blob.size;
  }

  async function processAndDownload() {
    if (state.isBusy || !state.file) return;
    const mappings = getMappings();
    if (!mappings.size) {
      setStatus("Select at least one field to anonymize.", "warning");
      return;
    }

    const totalRows = getActiveRowCount();
    setBusy(true);
    elements.progressWrap.hidden = false;
    updateProgress(0, totalRows, "Preparing data");
    setStatus("Anonymizing data...", "info");

    try {
      const filename = safeOutputFilename(state.file.name, state.extension);
      let outputSize;
      let detail = "";

      if (state.extension === "xlsx") {
        const outputSheets = await transformWorkbook(mappings);
        updateProgress(totalRows, totalRows, "Creating workbook");
        await yieldToBrowser();
        outputSize = exportWorkbook(outputSheets, filename);
        detail = ` with ${pluralize(outputSheets.length, "worksheet")}`;
      } else {
        const output = await transformData(mappings);
        updateProgress(totalRows, totalRows, "Creating download");
        await yieldToBrowser();
        outputSize = exportData(output, state.extension, filename);
      }

      setStatus(`Download started: ${filename} (${formatBytes(outputSize)})${detail}.`, "success");
    } catch (error) {
      setStatus(`The file could not be anonymized: ${error?.message || error}`, "danger");
    } finally {
      elements.progressWrap.hidden = true;
      setBusy(false);
    }
  }

  elements.clearFileButton.addEventListener("click", () => {
    resetFile();
    setStatus("File cleared.", "info");
  });

  marinUpload({
    button: elements.chooseFileButton,
    input: elements.fileInput,
    accept: [".csv", ".json", ".xlsx"],
    onFile: (file) => {
      if (state.isBusy) {
        setStatus("Wait for the current operation to finish before choosing another file.", "warning");
        return;
      }
      loadFile(file);
    },
    onMessage: (text) => setStatus(text, "warning")
  });

  elements.worksheetSelect.addEventListener("change", () => {
    if (state.isBusy || state.extension !== "xlsx") return;
    state.worksheetScope = elements.worksheetSelect.value;
    state.headers = collectSheetHeaders(getActiveSheets());
    renderFileSummary();
    updateWorksheetHelp();
    renderMappings();
    const scopeLabel = state.worksheetScope === "all"
      ? "all worksheets"
      : `worksheet ${getActiveSheets()[0]?.name || ""}`.trim();
    setStatus(`Field choices now apply to ${scopeLabel}.`, "info");
  });

  elements.bulkAction.addEventListener("change", () => {
    if (!elements.bulkAction.value) return;
    elements.mappingRows.querySelectorAll("select").forEach((select) => {
      select.value = elements.bulkAction.value;
      state.mappingSelections.set(select.dataset.column, select.value);
    });
    updateActionState();
  });

  elements.resetMappingsButton.addEventListener("click", resetMappings);
  elements.processButton.addEventListener("click", processAndDownload);

  clearStatus();
  updateActionState();
})();
