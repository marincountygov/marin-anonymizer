# Third-party notices

This package includes local browser builds of the following open-source libraries. Retain each project's license when redistributing an updated copy.

- Papa Parse 5.4.1: https://www.papaparse.com/ — MIT License
- SheetJS Community Edition 0.20.3: https://sheetjs.com/ — Apache License 2.0 (`libs/xlsx-LICENSE.txt`)
- CryptoJS 4.1.1: https://github.com/brix/crypto-js — MIT License
- Faker 3.1.0: https://github.com/Marak/Faker.js — MIT License

The Papa Parse, CryptoJS and Faker files under `libs/` are unchanged from the uploaded package.

## SheetJS source

The file is unchanged from the package SheetJS publishes:

- Source: https://cdn.sheetjs.com/xlsx-latest/xlsx-latest.tgz, downloaded 2026-12-11 (`package/dist/xlsx.full.min.js`)
- Package SHA-256: `8dc73fc3b00203e72d176e85b50938627c7b086e607c682e8d3c22c02bb99fe8`
- `xlsx.full.min.js` SHA-256: `cc015130aa8521e7f088f88898eba949ccdcbfb38df0bd129b44b7273c3a6f41`

SheetJS no longer publishes new versions to npm, so get updates from https://cdn.sheetjs.com/.

## Shell notices

The vendored Marin App Shell release under `vendor/marinos/` also includes or incorporates:

- Marin App Shell 1.0.0 — MIT License
- Pico CSS 2.1.1 — MIT License
- Lucide icons — ISC License and MIT License, as applicable
- Open Sans — SIL Open Font License 1.1

Retain the notices under `vendor/marinos/licenses/` when redistributing or upgrading the shell. The bundled `marinos.css` file retains the Pico CSS copyright and license header.
