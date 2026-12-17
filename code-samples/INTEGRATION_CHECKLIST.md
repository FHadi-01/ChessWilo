# Chess.com integration: behavior and privacy

This extension supports post-game study on Chess.com analysis pages. It does not automate moves or submit moves to Chess.com.

## Completed-game detection

When watching is enabled, the content script observes supported Chess.com play pages for a completed-game result and readable move list. It validates the moves locally before sending the completed game to the extension service worker. Detection depends on Chess.com page markup and language, so it is best effort.

The service worker also checks the public monthly archive on a schedule. Archive results may appear later than the game ends. The extension opens the newest detected review in an inactive tab; other recent games remain available in **Import game**.

## Chess.com analysis page review

On a supported Chess.com analysis page, the extension reads the visible move list and starts Stockfish locally in a hidden extension frame. It can work even when the game is missing from the public archive. The review badge and top-move arrows are drawn over the Chess.com board. The page's move list must be visible and parseable; if it is not, import the PGN into Chess Reviewer.

## Data and permissions

- `storage` saves the selected username, watch state, and up to 12 recent game records in Chrome local storage.
- `alarms` schedules periodic public archive checks.
- `https://api.chess.com/` is used for the public monthly game archive.
- `https://lichess.org/api/` is used for public Lichess game archives; archive imports are limited to standard games in the selected UTC month, up to 300 games per search.
- The content script is limited to the Chess.com page patterns in `manifest.json`. It reads visible moves on supported analysis pages and completed-game details when game watching is enabled.
- Engine analysis runs locally in an extension frame. The extension does not send positions to an external analysis service or load executable code from a remote host.

Stop watching in the import dialog to stop detection and archive checks and clear saved watch data and recent games. Open review tabs remain open until closed.

See the repository [privacy and permissions summary](../README.md#permissions-and-privacy) and [technical overview](README.md).

