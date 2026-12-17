# Chess.com Game Reviewer 🏆

A browser-based chess game analysis tool powered by Stockfish AI via WebAssembly. Analyze your games from Chess.com with professional-grade evaluation, move suggestions, and opening patterns - all running locally in your browser for maximum privacy!

## ✨ Features

- **Stockfish v17 Analysis** - Industry-standard chess engine running directly in browser
- **PGN Import & Export** - Load any game to analyze positions
- **Chess.com API Integration** - Fetch games by ID (public games) or PGN export
- **Interactive Board UI** - Full drag-and-drop gameplay interface
- **Evaluation Scores** - Centipawn evaluation + best move suggestions
- **Privacy-First Architecture** - No data sent to servers, everything runs locally

## 🚀 Quick Start

### Prerequisites

You'll need the Stockfish WASM binary for full functionality. Download it once:

```bash
# Windows PowerShell
Invoke-WebRequest -Uri "https://github.com/official-stockfish/WASM_builds/releases/download/v17/stockfish-17.wasm" `
    -OutFile "chess-reviewer-plans\code-samples\assets\stockfish-17.wasm"

# Or use Linux/Mac terminal:
wget https://github.com/official-stockfish/WASM_builds/releases/download/v17/stockfish-17.wasm \
    -O chess-reviewer-plans/code-samples/assets/stockfish-17.wasm
```

### Running Locally

```bash
# Navigate to project directory
cd chess-reviewer-plans/code-samples

# Start web server
python -m http.server 8000

# Open browser: http://localhost:8000/index.html
```

## 📚 Documentation

- **[README.md](code-samples/README.md)** - Complete usage guide and API reference  
- **[GETTING_STARTED.md](code-samples/GETTING_STARTED.md)** - Step-by-step setup instructions
- **[INTEGRATION_CHECKLIST.md](code-samples/INTEGRATION_CHECKLIST.md)** - Quick deployment verification

## 🎮 How to Use

### Method 1: Upload PGN File (Recommended)

1. Open the app in browser: http://localhost:8000/index.html
2. Click "Upload PGN" button
3. Select any PGN file from Chess.com or other sources
4. Game loads automatically with board position and move history

### Method 2: Load from Chess.com (Public Games Only)

1. Visit a public game on [Chess.com](https://www.chess.com/play/game/[GAME_ID])
2. Copy the numeric game ID from URL
3. Paste into app's "Game ID" field
4. Click "Load Game" - PGN will be fetched and displayed

### Analysis Features

- **Evaluate Position** - Get centipawn score (e.g., +18.5)
- **Best Move Suggestions** - Engine recommends optimal moves
- **Adjust Depth Slider** - Higher depth = more accurate but slower
- **Undo/Reset** - Experiment with different lines
- **Move History Display** - See all moves in PGN notation

## 🛠️ Technical Stack

| Component | Technology | License |
|-----------|------------|---------|
| Chess Logic | [chess.js](https://github.com/jhlynn/chess.js) | MIT |
| Board UI | [chessboard.js](https://github.com/jhlynn/chess.js) | MIT |
| Chess Engine | Stockfish v17 (WASM) | Apache 2.0 |

## 🔒 Privacy & Security

- ✅ **All analysis happens locally** - No game data sent to servers
- ✅ **No API keys required** for public games
- ✅ **Offline support** after initial WASM download
- ✅ **Open-source** - Full code transparency available in repo

## 📈 Performance Notes

- Initial load: ~30 seconds (downloading Stockfish WASM, then caching)
- Subsequent loads: <1 second (WASM cached in browser)
- Analysis speed: Depends on CPU and selected depth setting

## 🔮 Roadmap

See [`RESEARCH_AND_PLAN.md`](./RESEARCH_AND_PLAN.md) for complete architecture documentation and Phase 2 enhancements including multi-engine comparison, opening explorer integration, and player statistics dashboard.

## 🤝 Contributing

This project is built using open-source technology with a privacy-first approach. Feel free to:
- Submit bug reports or feature requests via issues
- Fork the repo and create pull requests
- Share improvements to the UI or documentation

## 📄 License

Built with ❤️ for the chess community. All code in this repository is available under MIT License.

## 🙏 Acknowledgments

- **Stockfish** - World's leading open-source chess engine  
- **[Chess.com API](https://github.com/chesscom/api)** - Public game data access
- **[chess.js & chessboard.js](https://github.com/jhlynn/chess.js)** - Chess logic and UI libraries

---

Made with ♟️ and 🏳️‍🌈 using open-source technology.
