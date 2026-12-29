# Contributing

Thanks for taking an interest in Chess Reviewer. The extension is intentionally dependency-light: the loadable application is in `code-samples/`, and the bundled runtime does not need a build step.

## Before opening a change

- Read the project [README](README.md) and [third-party notices](THIRD_PARTY_NOTICES.md).
- Keep changes focused and describe the user-visible behavior they affect.
- Do not add remote scripts, analytics, or new permissions without documenting why they are needed.
- Do not remove or alter upstream license and copyright notices for bundled dependencies.
- Avoid including personal game PGNs, usernames, tokens, browser profiles, or other private data in commits or screenshots.

## Development

Load `code-samples/` as an unpacked extension in Chrome. For manual PGN review in a browser, use the local web-server instructions in [`code-samples/README.md`](code-samples/README.md). No npm installation is required for the current runtime.

Run the automated tests from the repository root with Node.js 24 or newer: `node --test`. They use no dependencies and make no network requests.

When changing the extension, update the relevant usage, privacy, and limitation notes. If a change affects permissions, explain the new access in the pull request. Keep manual-import mode usable without enabling game watching.

## Reporting a problem

Open a GitHub issue with the browser version, the steps to reproduce the problem, and the expected and actual behavior. Remove usernames, game identifiers, and private PGN content unless they are necessary and you are comfortable sharing them publicly.

