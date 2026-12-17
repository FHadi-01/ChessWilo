# Getting Started - Chess.com Game Reviewer

## Quick Start (5 Minutes)

### Step 1: Download Stockfish WASM Binary (~30MB)

```bash
# Method A: Using wget (Linux/Mac)
wget https://github.com/official-stockfish/WASM_builds/releases/download/v17/stockfish-17.wasm -O code-samples/assets/stockfish-17.wasm

# Method B: Using curl (Linux/Mac)  
curl -L https://github.com/official-stockfish/WASM_builds/releases/download/v17/stockfish-17.wasm > code-samples/assets/stockfish-17.wasm

# Method C: Windows PowerShell
$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest -Uri "https://github.com/official-stockfish/WASM_builds/releases/download/v17/stockfish-17.wasm" -OutFile "code-samples\assets\stockfish-17.wasm"

# Method D: Manual download
# 1. Visit: https://github.com/official-stockfish/WASM_builds/releases/tag/v17
# 2. Download the .wasm file for your platform
# 3. Save it as: code-samples/assets/stockfish-17.wasm

# Create assets directory if it doesn't exist
mkdir -p chess-reviewer-plans/code-samples/assets
```

### Step 2: Open in Web Browser

```bash
cd chess-reviewer-plans/code-samples

# Option A: Using Python's built-in server (Python 3)
python -m http.server 8000
# Visit: http://localhost:8000

# Option B: Using Node.js HTTP server
npx serve . --port 8000
# Visit: http://localhost:8000

# Option C: Using PHP (if installed)
php -S localhost:8000
# Visit: http://localhost:8000

# Option D: Windows Command Prompt
cd code-samples
start http://localhost:8000
```

### Step 3: Load Your First Game

1. **Option A - Chess.com Game ID:**
   - Go to https://www.chess.com/play/game/123456 (or any game URL)
   - Copy the numeric game ID from the URL
   - Paste into the app's "Game ID" field and click **"Load Game"**

2. **Option B - PGN File:**
   - Open https://www.chess.com/play/ in a new tab
   - Go to any game, click "Share", then "PGN"
   - Copy the PGN text
   - In app, paste into file upload area or save as .pgn file

3. **Option C - Paste PGN Text:**
   - Open https://www.chess.com/play/ 
   - Get game's PGN via Share → PGN
   - Save as `chess-reviewer-plans/code-samples/my-game.pgn`
   - Upload in app or paste directly

---

## First Time Setup Checklist

Before using the application, verify these steps are complete:

- [ ] **Stockfish WASM file downloaded** to `code-samples/assets/stockfish-17.wasm`
- [ ] **HTML server started** and accessible via browser
- [ ] **Browser console shows no errors** when page loads (F12 → Console tab)
- [ ] **Loading overlay appears briefly**, then disappears automatically
- [ ] **Chessboard displays correctly** with pieces visible

---

## Using the Application

### Analyzing a Position

```javascript
// Click "Analyze Position" button
// or use depth slider to adjust analysis intensity:
// - Depth 5   : ~1 second (quick check)
// - Depth 10  : ~3 seconds (standard)  
// - Depth 15  : ~6-8 seconds (deep)
// - Depth 20+ : ~15 seconds (endgame precision)

// Results show:
// - Position evaluation (+/- centipawns)
// - Best move suggestion
// - Principal variation (recommended line)
```

### Game Controls

- **Undo Move**: Revert to previous position
- **Reset Game**: Return to starting position (new game)
- **Load Game**: Fetch from Chess.com via API
- **Upload PGN**: Load analysis-ready file directly

---

## Understanding the Output

### Position Evaluation

```
+200 cp    → White has advantage (~2 full pawn ahead)
+50 cp     → Slight white advantage  
≈ Draw     → Equal position (no clear edge)
-50 cp     → Slight black advantage  
-200 cp    → Black has advantage (~2 full pawns ahead)

Scale: ±3000+ = winning material (e.g., +3000 = 3 full pawn up)
```

### Engine Suggestions

The "Engine Suggests" box shows Stockfish's best move for current position, with confidence metrics.

---

## Troubleshooting Common Issues

### Issue: "Failed to load WASM" Error

**Cause**: File path incorrect or file not found  
**Solution**:
```bash
# Verify file exists and is accessible
ls -la chess-reviewer-plans/code-samples/assets/stockfish-17.wasm

# Check file size (~30MB expected)
du -h chess-reviewer-plans/code-samples/assets/stockfish-17.wasm

# Ensure path is relative from HTML root (not assets subfolder)
# File should be at: /assets/stockfish-17.wasm
```

### Issue: "Loading overlay stuck" 

**Cause**: WASM module failed to initialize  
**Solution**: Check browser console for specific error messages. Common causes:
- CORS issues (use localhost file:// URLs work fine)
- WASM binary incompatible with platform (should be universal)
- Insufficient memory (close other heavy apps first)

### Issue: Board shows empty or wrong pieces

**Cause**: chessboard.js library failed to load  
**Solution**: 
```bash
# Verify CDN link works by visiting in browser:
https://unpkg.com/@chrisoakman/chesscomjs@1.4.0/dist/chessboard-1.min.css
https://unpkg.com/@chrisoakman/chesscomjs@1.4.0/dist/chessboard-1.min.js
```

### Issue: PGN file loads but position is wrong

**Cause**: Chess.js has different move notation expectations  
**Solution**: This is expected behavior for incomplete/malformed PGNs. Full games load correctly from Chess.com API or properly formatted files.

---

## Advanced Usage

### Analyzing Multiple Positions Programmatically

```javascript
// Use the app's exposed interface (available in browser console)

// 1. Load position via PGN text
const pgn = "[Event \"Rapid Game\"]\n" + 
            "[White \"Player A\"]\n" + 
            "[Black \"Player B\"]\n" + 
            "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7";
await app.loadPGNFromText(pgn);

// 2. Analyze current position at depth 10
const result = await app.analyzePosition(10);
console.log('Evaluation:', result.score);
console.log('Best move:', result.bestMove);

// 3. Undo move and re-analyze
app.undoMove();
await app.analyzePosition();
```

### Using Browser Console for Debugging

```javascript
// Check engine status
console.log(app.engine.status); // Should show: 'ready', 'loading', or 'error'

// Get current FEN position
const fen = app.game.getFen();
console.log('Current FEN:', fen);

// Analyze without waiting for UI update
app.analyzePosition({ depth: 15, timeout: 5000 });
```

---

## Performance Tips

### For Best Experience

1. **Allow Cache**: First load takes time (WASM download), subsequent loads are instant
2. **Close Other Tabs**: Free up RAM for deep analysis runs
3. **Use HTTPS Proxy**: If running on network, consider self-signed cert or browser exception
4. **Disable Extensions**: Some ad-blockers interfere with chessboard.js

### Optimizing WASM Loading

```bash
# Browser handles caching automatically
# First load: ~10-30 seconds (download + initialization)
# Subsequent loads: Instant (uses cached version)

# To clear cache and restart:
# - Open browser DevTools → Application tab → Storage → Clear storage
# - Reload page (Ctrl+F5 on Windows/Linux, Cmd+Shift+R on Mac)
```

---

## What's Included in This Package

```
code-samples/
├── README.md              # This file + additional docs
├── index.html             # Main application interface
├── app.js                 # Core logic (engine integration, analysis)
└── css/
    └── styles.css         # Complete styling
```

### Dependencies (Loaded via CDN)

- **chess.js**: Game rules and state management (MIT License)
- **Chessboard.js**: Interactive board UI (MIT License)  
- **Stockfish v17 WASM**: Analysis engine (~30MB, GPL v3 with exceptions)

---

## Next Steps After First Run

Once you've analyzed a few games:

1. **Bookmark the app** for quick access
2. **Consider bookmarking Stockfish downloads page** for easy re-downloads
3. **Explore advanced settings** (adjust timeout, analysis depth defaults)
4. **Share with friends** - runs in any modern browser, no install needed!

---

## Need Help?

### Check These Files First:

1. [`README.md`](./README.md) - Complete usage guide and API reference
2. [`RESEARCH_AND_PLAN.md`](../../RESEARCH_AND_PLAN.md) - Architecture deep dive and advanced features
3. Browser console (F12 → Console tab) for error messages

### Common Questions

**Q: Why use WASM instead of native engine?**  
A: Privacy-focused, runs entirely in browser, no backend server needed, cross-platform compatibility.

**Q: Can I analyze opening positions from Lichess?**  
A: Yes! Copy FEN string → paste into app (advanced usage) or load from PGN file.

**Q: How does this compare to Chess.com's built-in analyzer?**  
A: Similar Stockfish backend, but runs locally for privacy and offers more control over analysis depth.

---

**Happy analyzing! ♟️🎯**
