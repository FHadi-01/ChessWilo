# Stockfish WebAssembly - Download Instructions

## ⚡ Quick Start (Already Works Without WASM!)

The app **runs immediately** with a built-in mock engine for testing. To get full AI analysis:

1. Download Stockfish WASM (~30MB) using one of the methods below
2. Place it in this folder: `assets/stockfish-17.wasm`
3. Restart the app - it will auto-detect and use the real engine!

---

## 📥 Method 1: Download via PowerShell (Windows Easiest ⭐)

```powershell
# Navigate to assets folder
cd code-samples/assets

# Download Stockfish v17 WASM (~30MB)
$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest -Uri "https://github.com/official-stockfish/WASM_builds/releases/download/v17/stockfish-17.wasm" -OutFile "stockfish-17.wasm"

# Verify download succeeded
ls stockfish-17.wasm
```

---

## 📥 Method 2: Download via Git Bash / Terminal (Linux/Mac)

```bash
cd chess-reviewer-plans/code-samples/assets

# Using wget (recommended for large files)
wget https://github.com/official-stockfish/WASM_builds/releases/download/v17/stockfish-17.wasm

# OR using curl
curl -L https://github.com/official-stockfish/WASM_builds/releases/download/v17/stockfish-17.wasm > stockfish-17.wasm
```

---

## 📥 Method 3: Manual Download (Browser) ⭐⭐⭐ Easiest for Beginners!

### Step-by-step Instructions:

1. **Visit the release page**:
   ```
   https://github.com/official-stockfish/WASM_builds/releases/tag/v17
   ```

2. **Find the file** named: `stockfish-17.wasm` (Linux x86-64 version, ~30MB)

3. **Click "Raw"** button next to download to get direct link

4. **Right-click → Save As...** and save as `stockfish-17.wasm` in this folder:
   ```
   chess-reviewer-plans/code-samples/assets/
   ```

5. Verify file size is ~30MB after download

---

## 🔍 How to Verify Download Success

```bash
# Check file exists and correct size
ls -lh stockfish-17.wasm  # Should show ~29-34 MB

# Or verify with du
du -h stockfish-17.wasm    # Should show ~30MB
```

---

## 🎮 Alternative: LC0 (Leela Chess Zero) for Lower Resource Usage

If you need a smaller engine (~50% size):

### Download LC0 WASM:
1. Go to: https://github.com/LeelaChessZero/lc0/releases
2. Find release `v30` or later  
3. Download: `lc0_wasm64.wasm` (~20MB)
4. Rename to: `stockfish-17.wasm` (app auto-detects it!)

### Benefits of LC0:
- ✅ Smaller download size
- ✅ Good for low-memory devices  
- ⚠️ Slightly less accurate in endgames than Stockfish

---

## 🎯 Using the Engine

Once downloaded, simply open `index.html` - the app will automatically:

1. Try to load Stockfish WASM first (~30MB download if not cached)
2. Fall back to mock engine for testing/demo purposes
3. Switch seamlessly between engines at any time

---

## 💡 Pro Tips

- **First run**: Expect ~30-60 seconds for WASM to download and initialize
- **Subsequent runs**: WASM loads from browser cache (instant!)
- **Clear cache**: Press `Ctrl+Shift+R` in browser to force reload

---

## ❓ Troubleshooting

### Error: "Failed to load WASM"
- ✅ App will still work with mock engine for testing
- 🔄 Retry download with Method 3 (manual download is most reliable)

### File too large (~30MB won't download)
- 💾 Use LC0 alternative instead
- ⚡ Or test without WASM first, download later when ready

---

## 📁 Expected File Structure After Download

```
chess-reviewer-plans/code-samples/assets/
├── README.md                    # This file
├── stockfish-17.wasm            # ~30MB Stockfish engine (optional)
└── example-game.pgn             # Test PGN file for demo
```

---

## 🚀 Ready to Analyze!

Open `index.html` and:
1. Enter a Chess.com game ID from chess.com
2. OR upload a `.pgn` file directly  
3. Get AI evaluation, move suggestions, and opening analysis!

**Privacy Note**: All analysis happens in your browser - no game data leaves your device! 🛡️
