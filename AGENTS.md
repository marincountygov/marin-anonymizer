# Agent instructions

## Outside code

Do not add a library, package, font, GitHub Action, container, outside script or copied code on your own. This goes for people and tools, tests included.

1. Try without it: the browser, Node or Python, the App Shell, Marin UI, or something already on `marin-digital-standards/security/approved-dependencies.json`.
2. If that does not work, stop. Fill in the request form in `marin-digital-standards/security/dependencies.md` and give it to the platform owner.
3. Add it only after the list has it, at the exact version listed.

`.github/workflows/shared-checks.yml` checks every pull request against the list. Never change that file, or hide a file from the check, to make it pass.
