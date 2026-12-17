# Chess.com integration: behavior and privacy

This extension supports post-game review. It does not automate moves, read live positions for engine advice, or submit moves to Chess.com.

## Completed-game detection

When watching is enabled, the content script observes supported Chess.com play pages for a completed-game result and readable move list. It validates the moves locally before sending the completed game to the extension service worker. Detection depends on Chess.com page markup and language, so it is best effort.

The service worker also checks the public monthly archive on a schedule. Archive results may appear later than the game ends. The extension opens the newest detected review in an inactive tab; other recent games remain available in **Import game**.

## Chess.com analysis badges

When a game has been reviewed, the extension can display its move-quality badge on the destination square in supported Chess.com analysis pages. These are review annotations for completed games; they do not show live engine suggestions.

## Data and permissions

- `storage` saves the selected username, watch state, and up to 12 recent game records in Chrome local storage.
- `alarms` schedules periodic public archive checks.
- `https://api.chess.com/` is used for the public monthly game archive.
- The content script is limited to the Chess.com page patterns in `manifest.json` and reads only completed-game details needed for review and display.
- Engine analysis runs locally in the reviewer tab. The extension does not send positions to an external analysis service or load executable code from a remote host.

Stop watching in the import dialog to stop detection and archive checks and clear saved watch data and recent games. Open review tabs remain open until closed.

See the repository [privacy and permissions summary](../README.md#permissions-and-privacy) and [technical overview](README.md).

