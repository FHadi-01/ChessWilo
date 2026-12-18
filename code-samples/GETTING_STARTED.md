# Getting started and troubleshooting

## Install the extension

Follow the [Chrome setup steps](../README.md#install-in-chrome). In **Load unpacked**, select this `code-samples` folder, which contains `manifest.json`. Keep the folder in place while the extension is installed.

After updating files, open `chrome://extensions`, click **Reload** for ChessWilo, then refresh open ChessWilo and Chess.com tabs.

## Use as a local web app

Manual PGN review works without installing the extension. From the repository root, run:

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory code-samples
```

Open `http://127.0.0.1:8000/`. Keep the terminal window open while using the page. The **Watch games** feature and Chess.com page badges require the Chrome extension. Opening `index.html` directly as a file can prevent JavaScript modules or WebAssembly from loading.

## Troubleshooting

### A game is not detected automatically

- Confirm that watching is enabled for the correct Chess.com username.
- Refresh the Chess.com play tab after installing or reloading the extension.
- Keep Chrome open. The page detector relies on Chess.com markup and may miss games if the result dialog or move list is unavailable.
- The public archive can be delayed. Search across the player's available archive and, if needed, narrow by UTC month in **Import game**, or import the game's PGN directly.

### The archive search returns no game

Check that the selected platform and username are correct. Public archive results can omit private, variant, and some computer games. Use the optional UTC month filter or PGN import for games that do not appear.

### Engine analysis does not start

Confirm that `vendor/stockfish-18-lite-single.js` and `vendor/stockfish-18-lite-single.wasm` are present. Reload the extension and reopen the review. If analysis is slow, choose **Quick** depth.

### Analysis does not start on Chess.com

Open a supported Chess.com analysis page with the move list expanded. The extension reads the visible moves and analyzes them locally in a hidden extension frame. Chess.com page markup can change; if its move list is not recognized, import the PGN into ChessWilo.

### Review badges do not appear on Chess.com

The badges are for completed games on supported analysis pages. Confirm the extension is enabled, the game has been reviewed, and the Chess.com tab was refreshed after the extension was installed or reloaded. Automatic page detection is best effort; importing the PGN into ChessWilo remains available.

## Limits

One game per import is supported, up to 800 half-moves and 500 KB of PGN text. Chess.com archive imports may not include all PGN metadata, such as clocks, comments, or ratings. For those details, import the original PGN file.
