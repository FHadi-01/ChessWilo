# Bundled dependencies

The example PGN contains the 1858 Opera Game. Engine files are in ../vendor.

- [Stockfish.js 18.0.0](https://www.npmjs.com/package/stockfish/v/18.0.0) by Chess.com and the Stockfish contributors, [source and build instructions](https://github.com/nmrugg/stockfish.js), [GPL v3](../vendor/GPL-3.0.txt), [authors](../vendor/AUTHORS.txt). Unmodified src/stockfish-18-lite-single.js and its matching WASM from the npm tarball. WASM SHA-256 `a8fbc05ec6920b56d7485826dcb02c5ffd2826bcbf751cf973046f237a9096f1`.
- [chess.js 1.4.0](https://github.com/jhlywa/chess.js) by Jeff Hlywa and contributors, [BSD 2-Clause](../vendor/chess-license.txt). The ES module comes from dist/esm/chess.js in the npm package.
- [Cburnett pieces](https://github.com/lichess-org/lila/tree/master/public/piece/cburnett) by Colin M. L. Burnett, [GPL v2 or later](https://github.com/lichess-org/lila/blob/master/COPYING.md). The SVG sources are in ../pieces. The [GPL v3](../vendor/GPL-3.0.txt) text is included.

The original research notes describe an earlier design. Consult the project README for current requirements.
