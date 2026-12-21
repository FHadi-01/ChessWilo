# ChessWilo

[Open the ChessWilo web app](https://chesswilo-d7wb1cqwf-h-83e9.vercel.app)

ChessWilo is a Chrome extension and browser-based chess game reviewer. It analyzes completed standard games with Stockfish 18 Lite locally, so board analysis does not require a remote engine service.

## At a glance

| | |
|---|---|
| Best for | Post-game study from Chess.com, Lichess, PGN files, or pasted PGN text |
| Runs in | Desktop Chrome as an unpacked extension; optional local web page |
| Analysis | Stockfish 18 Lite in a browser worker |
| Network use | Public Chess.com/Lichess archive and profile-image requests only |
| Account required | No account is required for bundled or manually imported games |

ChessWilo is deliberately a study tool: it does not play moves, automate live games, or provide live-game assistance.

## Features

- Review games from public Chess.com or Lichess archives, or import a PGN file or paste PGN text.
- Search a player's full available archive by default; optionally narrow the search to a month and year.
- See evaluations, the top engine moves, move-quality labels, opening names, player profiles, captured material, and the material balance.
- Explore alternate lines, retry mistakes, and step through or autoplay the game.
- Customize the board and analysis panel, arrow display, piece animation, and move sounds.
- Optionally watch a Chess.com username for completed games. When a game is detected, the extension can open a review in an inactive tab.
- Show completed-game move badges on supported Chess.com analysis boards, and start local analysis from the visible move list.
- Try the bundled Opera Game without connecting an account.

Ratings and move labels are estimates based on the bundled engine and selected analysis depth. They are not official ratings and do not reproduce Chess.com's analysis system.

## Install in Chrome

1. Download or clone this repository and extract it if needed.
2. In desktop Chrome, open `chrome://extensions` and enable **Developer mode**.
3. Select **Load unpacked** and choose the `code-samples` folder containing `manifest.json`.
4. Open **ChessWilo** from Chrome's extensions menu. The sample game loads automatically.

The extension does not require npm, a build step, or a local server. Keep the extracted folder in place while using the unpacked extension. After changing files, click **Reload** on `chrome://extensions` and refresh any open reviewer or Chess.com tabs.

## Review a game

- Select **Import game** to choose Chess.com or Lichess, search a username across the available archive, optionally narrow by UTC month, open a PGN file, or paste PGN text.
- Click a move to jump to it. Use the replay buttons, arrow keys, Home/End, or `F` to flip the board.
- Click an engine choice to play it on the board. Select a piece and destination square, or drag a piece, to explore a line. Select **Return** to resume the recorded game.
- Hover or focus the evaluation bar to see its exact score. Scores are shown from White's perspective: positive favors White, negative favors Black. `M` indicates a forced mate. Engine depth is a target; actual depth can vary with device speed.

For detailed controls and troubleshooting, see [Getting started](code-samples/GETTING_STARTED.md). For implementation details, see [Architecture and analysis notes](code-samples/README.md).

## Permissions and privacy

The extension requests `storage` and `alarms`, and access to the Chess.com and Lichess public game APIs for archive searches and player profile images. Archive searches send the selected username and optional month to the chosen provider. Its content script runs only on the Chess.com page patterns listed in [`manifest.json`](code-samples/manifest.json) to read visible moves on analysis pages, detect completed games, and display review badges.

Stockfish analysis runs locally in a Web Worker. The extension stores the watch preference and up to 12 recent game records in Chrome local storage. Manually imported PGNs are processed in the browser. The extension has no analytics service and does not load remote scripts.

ChessWilo is designed for post-game study. It does not play moves for you or provide move suggestions during a live game.

## Project status and licensing

The original project code is licensed under the [MIT License](LICENSE). That license does not replace the separate terms for bundled third-party components; see [third-party notices](THIRD_PARTY_NOTICES.md).

## Repository layout

```text
code-samples/       Loadable Chrome extension and optional local web app
THIRD_PARTY_NOTICES.md  Attributions and bundled dependency licenses
CONTRIBUTING.md     Contribution and change guidance
CHANGELOG.md        Project changes
```

## Known limitations

- Automatic result detection depends on Chess.com page markup and language. The public archive can update late; use PGN import when a game is missing.
- Archive searches cover publicly available standard games. Private, variant, and some computer games may need manual PGN import. Availability and request limits depend on Chess.com and Lichess.
- Opening names come from a built-in opening list, not a complete opening database.
- Phase labels and estimated performance are heuristic. Some games end in the middlegame without reaching a simplified endgame.
- The extension is designed for Chrome. Other Chromium browsers may work, but are not a release target yet.
