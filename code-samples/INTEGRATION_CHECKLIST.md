# Runtime behavior

- Chrome Manifest V3 uses local storage, alarms, a content script on selected Chess.com pages, and access to api.chess.com for public game archives.
- Watching starts only after the first successful archive request. Existing games seed the recent picker. New results open an inactive tab. A service worker serializes watch changes and archive checks.
- A content script waits for an end dialog. Page detection is best effort and depends on Chess.com markup and language. Page imports reconstruct standard chess notation and omit clocks, annotations and ratings. Import the original PGN to use its metadata.
- A review tab owns one Stockfish worker at a time. Closing that tab ends its analysis. The watcher remains available until stopped.
- Archived or imported games can be replayed offline once loaded. New archive requests need internet access. No external scripts are fetched.

[Usage](../README.md) · [Engine details](README.md)
