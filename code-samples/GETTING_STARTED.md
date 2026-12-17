# Installation and troubleshooting

Follow the [Chrome instructions](../README.md). Select the extracted folder that directly contains manifest.json. Keep vendor, pieces, css and assets together. No build or npm install is required.

**Web mode** supports manual import and analysis. From the repository root run `python -m http.server 8000 --bind 127.0.0.1 --directory code-samples`, then open http://127.0.0.1:8000/. Watch games requires the Chrome extension. Opening index.html as a file can block module loading and WebAssembly.

**No automatic review** — Check the username, refresh the play page after installation, and keep Chrome running. Page detection depends on the English result dialog and a complete readable move list. The fallback public archive may update much later. For immediate review, import the completed game's PGN.

**Stockfish unavailable** — Confirm that both stockfish-18-lite-single.js and stockfish-18-lite-single.wasm are present in vendor. Reload the extension and reopen its page. Use Quick on slower machines.

**No archive results** — Check the username and the UTC month. Games outside the public standard archive, including many computer games, require manual PGN import.
