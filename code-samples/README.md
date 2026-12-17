# Architecture and analysis notes

This folder is the unpacked Chrome extension. It also supports manual review in a local web server. All executable application code and engine assets are included here; there is no package installation or build step.

## Runtime components

- `background.js` manages watch settings, recent games, and periodic archive checks through the Manifest V3 service worker.
- `finished.js` detects completed games on supported Chess.com pages and handles review badges on analysis pages.
- `archive.js` requests games from Chess.com or Lichess public monthly archives.
- `app.js` imports PGN, renders the board and move list, manages variations and retry prompts, and summarizes the review.
- `engine.js` runs Stockfish in a Web Worker and normalizes UCI scores for display.
- `vendor/` contains Stockfish, chess.js, their notices, and the GPL license text. `pieces/` contains the board piece artwork.

## Analysis behavior

Stockfish searches positions at the selected depth. Quick and Standard use a shorter time limit than Deep. The reviewer prioritizes the selected position, then its predecessor, before analyzing the rest of the game. Closing the review tab stops its worker. Changing depth clears cached nonterminal scores.

Scores are normalized to White's perspective. The evaluation graph maps centipawns through a bounded curve; move labels compare that curve before and after a move from the player's perspective. This keeps already decisive positions from dominating the label calculation, but makes labels sensitive to engine depth and time. They are approximate and do not match Chess.com's proprietary classifications.

Opening names prefer PGN opening and variation headers, then use a built-in list of common opening lines. Unusual lines without tags may remain unidentified. Performance bands are a rough summary of the engine's expected-score changes. Phase labels use material simplification as a heuristic. Chess has no universal move number or material boundary for an endgame, and a game can finish without reaching one.

## Local web mode

For manual PGN review without Chrome extension APIs, serve this directory from localhost:

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory code-samples
```

Then open `http://127.0.0.1:8000/`. Watching games, analysis overlays, and page badges require the Chrome extension. See [Getting started](GETTING_STARTED.md) for setup and troubleshooting.

