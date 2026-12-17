# Chess Reviewer

Review finished standard chess games with Stockfish 18 Lite in Chrome. The extension includes the engine, rules, board pieces and a sample game. No separate download, account login, API key or local server is needed for the extension.

## Set up in Chrome

1. Download the repository with **Code → Download ZIP** and extract it. Keep the extracted folder in a permanent location.
2. Open `chrome://extensions` in desktop Chrome 120 or later. Turn on **Developer mode**, choose **Load unpacked**, then select **code-samples** inside the extracted repository. This folder contains `manifest.json`.
3. Pin **Chess Reviewer** from Chrome's extensions menu. Open it to see the Opera Game analyzed automatically.
4. Choose **Watch games**, enter your public Chess.com username, and choose **Start watching**. Refresh any Chess.com play tabs that were already open when you installed the extension.

When updating an existing installation, replace the files in the same folder, click Reload in Chrome's extensions manager, then refresh open game pages.

## Background reviews

While watching, the extension looks for a visible result dialog on supported Chess.com play pages. After the result appears it tries to read both player names and the recorded moves. The extension validates the moves before opening a review in an inactive tab. The **NEW** badge opens the latest pending review. Leave its tab open while it analyzes. Chrome can suspend inactive tabs.

If the page layout, language or move list prevents detection, Chrome also checks the public monthly archive about once per minute. The archive may be cached for hours. If multiple games arrive together, only the newest opens automatically. Use **Import game** to choose another. The **!** badge indicates a lookup error. The extension retries after five minutes.

Select **Watching → Stop watching and clear recent games** to disable detection, cancel archive checks and remove the saved username and recent games. Existing review tabs remain open.

## Manual import and review

- Under **Import game**, search by username and UTC month. Filter the results by opponent, game ID or URL. Choose the month the game ended. A game ID alone cannot identify its monthly archive.
- If a game is missing, export its PGN from Chess.com, then open the file or paste the text. Use one standard game per import, up to 800 half-moves and 500 KB.
- Click a move or the chart to jump. Use the arrow keys to step, Home and End to jump, and F to flip. Drag a piece or click two squares to try a line. **Return** goes back to the recorded game.
- Scores are shown in pawns from White's perspective. Positive scores favor White. M indicates a forced mate. The suggested move is for the side to play. The selected depth is a target with a time limit per position. The displayed depth is the actual depth reached.
- **Next mistake** jumps to a large change in evaluation. The labels are local estimates. See [analysis details](code-samples/README.md).

## Privacy and dependencies

Analysis runs in a local Web Worker. The extension displays suggestions only in the reviewer. It does not inject advice into Chess.com. The public archive receives the requested username and month. Chrome stores watch settings and up to 12 recent game records locally. Manually pasted games are processed in the review tab. No tracking or cloud analysis service is included.

[Setup and troubleshooting](code-samples/GETTING_STARTED.md) · [Dependencies and licenses](code-samples/assets/README.md) · [Implementation notes](code-samples/INTEGRATION_CHECKLIST.md)
