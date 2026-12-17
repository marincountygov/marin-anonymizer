# Marin Anonymizer

Hide personal data in CSV, JSON and Excel files

Marin Anonymizer is a browser-only MarinOS utility for replacing values in CSV, JSON, and XLSX files. Files are read, transformed, and downloaded locally. The page does not upload selected data.

## Run locally

Clone or download this repository's files and either place them on your webserver or open index.html from your computer's file system.

No package manager or build step is required. File processing remains local to the browser. The shared MarinOS shell may use an internet connection to load the MarinOS catalog and recent repository updates; those optional interface features do not receive the selected file or its contents.

## Workflow

1. Drop one supported file anywhere on the page or select **Choose file**.
2. For XLSX files, choose one worksheet or **All worksheets**.
3. Choose an anonymization action for one or more fields. When multiple worksheets are selected, a rule applies to every matching field name across those worksheets.
4. Select **Anonymize and download**.
5. Review the downloaded file before sharing or using it.

## Supported input

- CSV with a header row
- JSON with a top-level array of objects
- XLSX with one or more worksheets; choose one worksheet or all worksheets after opening the file

The XLSX output is a new data-only workbook. When all worksheets are selected, the output remains one XLSX file with the selected worksheet names, order, and hidden state. It does not preserve formulas, formatting, charts, or other workbook features.

## Anonymization actions

- **Hash with SHA-256:** repeatable pseudonymous value
- **Redact:** `---REDACTED---`
- **Synthetic full name**
- **Synthetic email address**
- **Synthetic phone number**
- **Synthetic street address**
- **Synthetic past date**

Repeated source values in the same field receive the same synthetic replacement during one download. Different values get different replacements, except dates, and except in very large files that use up the sample names. Synthetic mappings are not stored and will differ after a reload or a later download.

## Important security limitation

SHA-256 hashing is pseudonymization, not guaranteed anonymization. Common or predictable source values can be guessed by hashing candidate values and comparing the result. This app does not determine whether a dataset is legally or operationally safe to release.

## Home screen

The app can be added to a phone's, tablet's or computer's home screen, where it opens in its own window. After one visit with a connection, it also opens offline. It comes from the shared App Shell (`pwa:` in `marin.yml`).

## Security

Marin Anonymizer follows the [MarinOS security standard](https://github.com/marincountygov/marin-digital-standards/blob/main/security/standard.md). See [`SECURITY.md`](SECURITY.md) to report an issue, the app's own `#security` section for a plain-language summary, or **Important security limitation** above for what anonymization in this app does and does not guarantee.

## Local dependencies

The app carries one outside library, the Excel reader, under `libs/`:

- SheetJS 0.20.3

Do not replace it with a runtime CDN reference. The rest is the browser's own code or ours:

- Hashing uses the browser's built-in SHA-256. Browsers offer it on https pages, on localhost and for a file opened from your computer, not on plain http pages.
- `assets/csv.js` reads and writes CSV text.
- `assets/samples.js` makes the synthetic values. Names and streets are made up, emails use the example domains, and phone numbers use 555-01xx, which is set aside for fiction.

Hash values must stay the same from one release to the next, so people can match files hashed at different times. The browser test checks them.

## Tests

Run the static checks (Python 3) and the CSV and sample-value tests (optional Node.js):

```sh
bash scripts/check.sh
```

Browser tests require **test-only** Python packages and Chromium; neither is needed by the published app:

```sh
python3 -m pip install -r tests/requirements.txt
python3 -m playwright install chromium
bash scripts/check.sh --browser
```

The browser test serves the app from a localhost URL subpath, uploads only the invented records in `tests/fixtures/synthetic-records.csv`, then downloads and independently checks the resulting CSV, JSON, and XLSX files. It verifies redaction, unsalted SHA-256 output, synthetic values, blanks, leading-zero IDs, unchanged fields, and the names and hidden state of XLSX worksheets. The JSON and XLSX inputs are generated from the same fixture at test time. No selected data is uploaded to a remote server.

If the runner blocks browser navigation to localhost, run `bash scripts/check.sh --browser-in-memory` instead. This uses the same checked-in HTML, app code, and Excel reader inside an in-memory browser page. **This fallback tests the data transformations and downloads but does not test HTTP loading, asset URL routing, or Content Security Policy enforcement.** To use a specific installed browser, set `CHROMIUM_EXECUTABLE=/path/to/chromium`.

## MarinOS integration

Marin Anonymizer vendors Marin App Shell under `vendor/marinos/`. The pinned shell version is recorded in `marin.yml`.

The shell provides the MarinOS banner and catalog menu, application header, standard About, Security, Accessibility, and Updates sections, navigation, footer with its feedback link, responsive behavior, shared design tokens, and common accessibility infrastructure. Application-specific behavior and styling remain in `assets/app.js` and `assets/app.css`.

Do not edit files under `vendor/marinos/` in this repository. Upgrade the shell by replacing that complete directory with a tagged shell release and updating `platform.shell` in `marin.yml`. The app-level fonts remain under `vendor/fonts/`.
