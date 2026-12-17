# Reviewer internals

[Installation and controls](../README.md) · [Local web mode](GETTING_STARTED.md) · [Attributions](assets/README.md)

The extension root is this directory. Chrome starts background.js as a module service worker. finished.js observes supported Chess.com pages while watching is enabled. archive.js handles public monthly games. app.js reads PGN with chess.js and queues positions for engine.js. All executable dependencies are local.

Stockfish receives the starting FEN and the move sequence for each position. Each search targets depth 9, 12 or 16 and has a 1.5 second time limit at 9 and 12, or 5 seconds at 16. Worker startup and stalled searches have separate timeouts. The review prioritizes the displayed position and its predecessor. Pausing terminates the worker. Changing depth clears previous nonterminal scores.

The graph scales centipawns using tanh(cp / 400). The move labels compare tanh(cp / 600) before and after a move from the mover's perspective. A drop of at least 0.25 earns ? and a drop of at least 0.50 earns ??. The engine's first choice is exempt. This heuristic compresses changes in already won positions. It is sensitive to depth, search time and engine differences. It does not reproduce Chess.com's grading.

The legacy benchmark.py is a planning mock and is unrelated to the browser engine.
