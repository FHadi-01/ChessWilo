# Bundled third-party assets

`example-game.pgn` is the 1858 Opera Game, included as a sample for the reviewer. The bundled engine and chess rules library are in `../vendor`; piece artwork is in `../pieces`.

## Stockfish.js 18.0.0

The extension bundles the single-threaded Stockfish.js Lite build and its matching WebAssembly file from the `stockfish` npm package. Stockfish.js is distributed under the GNU General Public License, version 3. The license text and upstream authors list are included in `../vendor/GPL-3.0.txt` and `../vendor/AUTHORS.txt`.

- Package: [stockfish 18.0.0](https://www.npmjs.com/package/stockfish/v/18.0.0)
- Source and build instructions: [nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js)
- Bundled WebAssembly SHA-256: `a8fbc05ec6920b56d7485826dcb02c5ffd2826bcbf751cf973046f237a9096f1`

## chess.js 1.4.0

The extension bundles the ES module from the `chess.js` distribution. It is distributed under the BSD 2-Clause License; the license and copyright notice are included in `../vendor/chess-license.txt`.

- Source: [jhlywa/chess.js](https://github.com/jhlywa/chess.js)

## Cburnett chess-piece artwork

The SVG piece artwork is by Colin M. L. Burnett and is distributed under GPL version 2 or, at your option, any later version. The upstream license is available in [lichess-org/lila](https://github.com/lichess-org/lila/blob/master/COPYING.md). The project includes the GPL version 3 license text in `../vendor/GPL-3.0.txt`.

## Notices

These components keep their own copyrights and license terms. See also the repository-level [third-party notices](../../THIRD_PARTY_NOTICES.md). The repository's [MIT License](../../LICENSE) covers the original project code; these third-party components remain under the licenses identified above.

