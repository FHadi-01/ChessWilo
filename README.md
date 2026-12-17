# Chess Reviewer

Chess Reviewer is a Chrome extension for reviewing completed standard chess games. It runs Stockfish 18 Lite locally, so game analysis does not need a chess-analysis account or a remote engine service.

## Features

- Find and review finished standard games from Chess.com or Lichess public archives, or import a PGN file or paste PGN text.
- See evaluations, the top three engine moves, move-quality labels, and opening names on the review board.
- Explore alternate lines, retry mistakes, and step through the game with the keyboard or move list.
- Optionally watch a Chess.com username for completed games. When a game is detected, the extension can open a review in an inactive tab.
- Show completed-game move badges on supported Chess.com analysis boards.
- Start local analysis from the visible move list on a supported Chess.com analysis board, even when the game is absent from the public archive.
- Use the bundled Opera Game to try the reviewer without connecting an account.

Ratings and move labels are estimates from the bundled engine and the selected analysis depth. They are not official ratings and do not reproduce Chess.com's analysis system.

## Install in Chrome

1. Download or clone this repository and extract it if needed.
2. In desktop Chrome, open `chrome://extensions` and enable **Developer mode**.
3. Select **Load unpacked** and choose the `code-samples` folder. It is the folder that contains `manifest.json`.
4. Open **Chess Reviewer** from Chrome's extensions menu. The sample game loads automatically.

The extension does not require npm, a build step, or a local server. Keep the extracted folder in place while using the unpacked extension. After changing files, click **Reload** on `chrome://extensions` and refresh any open reviewer or Chess.com tabs.

## Review a game

- Select **Import game** to choose Chess.com or Lichess, search a username and UTC month, filter matching games, open a PGN file, or paste a single PGN.
- Click a move to jump to it. Use the replay buttons, arrow keys, Home/End, or `F` to flip the board.
- Click an engine choice to play it on the board. Select a piece and destination square, or drag a piece, to explore a line. Select **Return** to resume the recorded game.
- Scores are shown from White's perspective: positive favors White, negative favors Black. `M` indicates a forced mate. Engine depth is a target; actual depth can vary with device speed.

For detailed controls and troubleshooting, see [Getting started](code-samples/GETTING_STARTED.md). For implementation details, see [Architecture and analysis notes](code-samples/README.md).

## Permissions and privacy

The extension requests `storage` and `alarms`, and access to the Chess.com and Lichess public game APIs for archive searches. Archive searches send the selected username and month to the chosen provider. Its content script runs only on the Chess.com page patterns listed in [`manifest.json`](code-samples/manifest.json) to read visible moves on analysis pages, detect completed games, and display review badges.

Stockfish analysis runs locally in a Web Worker. The extension stores the watch preference and up to 12 recent game records in Chrome local storage. Manually imported PGNs are processed in the browser. The extension has no analytics service and does not load remote scripts.

Chess Reviewer is designed for post-game study. It does not play moves for you or provide move suggestions during a live game.

## Project status and licensing

The project license for Chess Reviewer's original code has not yet been selected. Bundled dependencies keep their own licenses; see [third-party notices](THIRD_PARTY_NOTICES.md). Select and review a project license before public distribution.

## Repository layout

```text
code-samples/       Loadable Chrome extension and optional local web app
THIRD_PARTY_NOTICES.md  Attributions and bundled dependency licenses
CONTRIBUTING.md     Contribution and change guidance
CHANGELOG.md        Project changes
```

## Known limitations

- Automatic result detection depends on Chess.com page markup and language. The public archive can update late; use PGN import when a game is missing.
- Archive search covers public standard games. Private, variant, and some computer games may need manual PGN import.
- Opening names come from a small built-in opening list, not a complete opening database.
- Phase labels and estimated performance are heuristic. Some games end in the middlegame without reaching a simplified endgame.
- The extension has been developed for Chrome. Other Chromium browsers may work, but are not a release target yet.

